"use server";
import { revalidatePath } from "next/cache";
import { and, eq, gt, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { enqueue } from "@/lib/jobs";
import { notify } from "@/lib/notify";
import { saveFile } from "@/lib/storage";
import { adAccountOf, blockApproval, setAdAccount, setAutoDrafts, startDraft, type Spec } from "@/lib/campaigns";
import { cityRadius } from "@/lib/metaLimits";
import { adAccountUsers } from "@/lib/adAccounts";
import { approvalValid, approvedSpec, dropStaleApproval } from "@/lib/campaignApproval";

const LOCKED = ["drafting", "creating", "live"]; // no edits while the AI or Meta is working on it, or while it runs

const back = (id: string) => revalidatePath(`/admin/customers/${id}`);
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
function own(fd: FormData) {
  const customerId = str(fd, "customerId"), campaignId = str(fd, "campaignId");
  const camp = db.select().from(schema.campaigns).where(and(eq(schema.campaigns.id, campaignId), eq(schema.campaigns.customerId, customerId))).get();
  return { customerId, camp };
}
const touch = (id: string, v: Partial<typeof schema.campaigns.$inferInsert>) =>
  db.update(schema.campaigns).set({ ...v, updatedAt: new Date() }).where(eq(schema.campaigns.id, id)).run();

export type AdAccountState = { ok: boolean; msg: string; confirm?: string } | null;

/** Saves the ad account a person picked or typed. An account another client already uses needs a second, explicit yes. */
export async function adminSetAdAccount(_: AdAccountState, fd: FormData): Promise<AdAccountState> {
  await requireAdmin();
  const customerId = str(fd, "customerId");
  const typed = str(fd, "adAccountId");
  const digits = typed.replace(/^act_/, "").replace(/\D/g, "");
  if (typed && !digits) return { ok: false, msg: "That isn't an ad account ID. It is a number, like act_1234567890." };
  const next = digits ? `act_${digits}` : null;
  if (next === adAccountOf(customerId)) return { ok: true, msg: "Already saved." };
  const running = db.select({ name: schema.campaigns.name }).from(schema.campaigns)
    .where(and(eq(schema.campaigns.customerId, customerId), inArray(schema.campaigns.status, ["creating", "live"]))).get();
  if (running) return { ok: false, msg: `Pause "${running.name}" first. It is running in the current ad account.` };
  const other = next ? adAccountUsers(customerId).get(next) : undefined;
  if (next && other && str(fd, "confirm") !== next) return { ok: false, confirm: next, msg: `${other} already uses this ad account. Ads for this client would spend from it too.` };
  setAdAccount(customerId, next);
  back(customerId);
  return { ok: true, msg: next ? "Ad account saved." : "Ad account removed." };
}

/** Switches automatic first drafts on or off, for every client. */
export async function adminSetAutoDrafts(fd: FormData) {
  await requireAdmin();
  setAutoDrafts(str(fd, "on") === "1");
  back(str(fd, "customerId"));
}

/** AI drafts a campaign (plan, audience, 2-3 ads; reuses posts or makes new images). */
export async function adminDraftCampaign(fd: FormData) {
  await requireAdmin();
  const customerId = str(fd, "customerId");
  const row = startDraft(customerId, str(fd, "note"));
  enqueue("campaign_draft", { campaignId: row.id }, { customerId });
  back(customerId);
}

export async function adminSaveCampaign(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp || LOCKED.includes(camp.status)) return;
  const s = JSON.parse(camp.spec || "{}") as Spec;
  const num = (k: string, d: number) => (Number(str(fd, k)) || d);
  const next: Spec = {
    ...s,
    objective: (["whatsapp", "calls", "traffic", "awareness"].includes(str(fd, "objective")) ? str(fd, "objective") : s.objective) as Spec["objective"],
    daily_budget_inr: Math.max(100, num("daily_budget_inr", s.daily_budget_inr || 300)),
    start: str(fd, "start") || s.start, end: str(fd, "end") || s.end,
    locations: str(fd, "locations").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 5),
    radius_km: cityRadius(num("radius_km", s.radius_km)),
    age_min: Math.max(18, num("age_min", s.age_min || 21)), age_max: Math.min(65, num("age_max", s.age_max || 55)),
    website: str(fd, "website") || undefined,
  };
  touch(camp.id, { name: str(fd, "name").slice(0, 80) || camp.name, spec: JSON.stringify(next), error: null });
  dropStaleApproval(camp.id); // a changed plan needs a new approval
  back(customerId);
}

export async function adminSaveAd(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp || LOCKED.includes(camp.status)) return;
  const adId = str(fd, "adId");
  if (str(fd, "remove") === "1") db.delete(schema.campaignAds).where(and(eq(schema.campaignAds.id, adId), eq(schema.campaignAds.campaignId, camp.id))).run();
  else {
    const ad = db.select().from(schema.campaignAds).where(and(eq(schema.campaignAds.id, adId), eq(schema.campaignAds.campaignId, camp.id))).get();
    const v = { primaryText: str(fd, "primaryText").slice(0, 600), headline: str(fd, "headline").slice(0, 60), description: str(fd, "description").slice(0, 60) || null };
    if (ad && (v.primaryText !== (ad.primaryText || "") || v.headline !== (ad.headline || "") || v.description !== (ad.description || null)))
      db.update(schema.campaignAds).set({ ...v, metaCreativeId: null, metaAdId: null }).where(eq(schema.campaignAds.id, ad.id)).run();
  }
  dropStaleApproval(camp.id);
  back(customerId);
}

/** Adds one of the client's existing posts or reels as an ad. */
export async function adminAddContentAd(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp || LOCKED.includes(camp.status)) return;
  const it = db.select().from(schema.contentItems).where(and(eq(schema.contentItems.id, str(fd, "contentItemId")), eq(schema.contentItems.customerId, customerId))).get();
  if (!it?.mediaPath) return;
  const cp = JSON.parse(it.copy || "{}");
  const cap = String(cp.instagram_caption || cp.facebook_post || "").split("\n").filter((l) => l.trim() && !l.trim().startsWith("#")).slice(0, 3).join("\n");
  db.insert(schema.campaignAds).values({
    campaignId: camp.id, source: "content", contentItemId: it.id, mediaPath: it.mediaPath, kind: /\.(mp4|mov)$/i.test(it.mediaPath) ? "video" : "image",
    primaryText: cap, headline: String(cp.on_image_text || cp.cover_text || "").slice(0, 40),
  }).run();
  dropStaleApproval(camp.id);
  back(customerId);
}

/** Uploads image/video files as ads (one ad per file). */
export async function adminUploadAds(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp || LOCKED.includes(camp.status)) return;
  for (const f of fd.getAll("files")) {
    if (!(f instanceof File) || !f.size) continue;
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    if (!["jpg", "jpeg", "png", "webp", "mp4", "mov"].includes(ext) || f.size > 200 * 1024 * 1024) continue;
    const rel = saveFile(`${customerId}/campaigns/${camp.id}/upload-${Date.now()}-${f.name.replace(/[^\w.-]/g, "_")}`, Buffer.from(await f.arrayBuffer()));
    db.insert(schema.campaignAds).values({ campaignId: camp.id, source: "upload", mediaPath: rel, kind: ["mp4", "mov"].includes(ext) ? "video" : "image", primaryText: "", headline: "" }).run();
  }
  dropStaleApproval(camp.id);
  back(customerId);
}

export async function adminSendCampaignToClient(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp || LOCKED.includes(camp.status)) return;
  const error = await blockApproval(camp.id);
  if (error) { touch(camp.id, { error }); return back(customerId); }
  touch(camp.id, { status: "client_review", error: null });
  notify(customerId, { kind: "approvals_due", email: true, dedupeKey: `campaign_review:${camp.id}:${Date.now()}`, link: "/app/campaigns", cta: "Review the campaign", title: `Please approve your ad campaign: ${camp.name}`, body: "We've prepared a Meta ad campaign for you: the ads, the audience, the budget and the dates. Nothing runs or spends until you approve it." });
  back(customerId);
}

/** For approvals given outside the app (WhatsApp, phone). Recorded as approved by the team. */
export async function adminMarkClientApproved(fd: FormData) {
  const admin = await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp || LOCKED.includes(camp.status)) return;
  const error = await blockApproval(camp.id);
  if (error) { touch(camp.id, { error }); return back(customerId); }
  touch(camp.id, { error: null, spec: approvedSpec(camp, `team (${admin.email}) on the client's behalf`), status: ["in_meta", "paused"].includes(camp.status) ? camp.status : "approved" });
  back(customerId);
}

/** Creates everything in the client's ad account, PAUSED (no spend). */
export async function adminCreateInMeta(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp || camp.status === "creating" || camp.status === "live") return;
  touch(camp.id, { status: "creating", step: "Queued", error: null });
  enqueue("campaign_create", { campaignId: camp.id }, { customerId });
  back(customerId);
}

export async function adminGoLive(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp?.metaCampaignId || !["in_meta", "paused"].includes(camp.status) || !approvalValid(camp)) return;
  enqueue("campaign_live", { campaignId: camp.id }, { customerId });
  touch(camp.id, { step: "Going live…" });
  back(customerId);
}

export async function adminPauseCampaign(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp?.metaCampaignId) return;
  const { pauseInMeta } = await import("@/lib/campaigns");
  try { await pauseInMeta(camp.id); } catch (e) { touch(camp.id, { error: String(e instanceof Error ? e.message : e).slice(0, 400) }); }
  back(customerId);
}

export async function adminSyncCampaign(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp?.metaCampaignId) return;
  enqueue("campaign_sync", { campaignId: camp.id }, { customerId });
  back(customerId);
}

/** Deletes a campaign that was never created in Meta. */
export async function adminDeleteCampaign(fd: FormData) {
  await requireAdmin();
  const { customerId, camp } = own(fd);
  if (!camp || camp.metaCampaignId) return;
  db.delete(schema.campaignAds).where(eq(schema.campaignAds.campaignId, camp.id)).run();
  db.delete(schema.campaigns).where(eq(schema.campaigns.id, camp.id)).run();
  back(customerId);
}

// ---------------------------------------------------------------- job queue controls (this client)
const FAR = () => new Date(Date.now() + 3650 * 86400e3);

export async function adminHoldJob(fd: FormData) {
  await requireAdmin();
  const customerId = str(fd, "customerId");
  db.update(schema.jobs).set({ runAt: FAR() }).where(and(eq(schema.jobs.id, str(fd, "jobId")), eq(schema.jobs.customerId, customerId), eq(schema.jobs.status, "queued"))).run();
  back(customerId);
}
export async function adminRunJobNow(fd: FormData) {
  await requireAdmin();
  const customerId = str(fd, "customerId");
  db.update(schema.jobs).set({ runAt: new Date() }).where(and(eq(schema.jobs.id, str(fd, "jobId")), eq(schema.jobs.customerId, customerId), eq(schema.jobs.status, "queued"))).run();
  back(customerId);
}
export async function adminCancelJob(fd: FormData) {
  await requireAdmin();
  const customerId = str(fd, "customerId");
  const j = db.select().from(schema.jobs).where(and(eq(schema.jobs.id, str(fd, "jobId")), eq(schema.jobs.customerId, customerId), eq(schema.jobs.status, "queued"))).get();
  if (!j) return;
  db.update(schema.jobs).set({ status: "failed", error: "Cancelled by admin", finishedAt: new Date() }).where(eq(schema.jobs.id, j.id)).run();
  if (j.type === "generate_item") {
    const p = JSON.parse(j.payload || "{}");
    db.update(schema.contentItems).set({ status: "failed", error: "Cancelled by admin" }).where(and(eq(schema.contentItems.id, p.itemId), eq(schema.contentItems.status, "planned"))).run();
  }
  back(customerId);
}
export async function adminHoldAllJobs(fd: FormData) {
  await requireAdmin();
  const customerId = str(fd, "customerId");
  db.update(schema.jobs).set({ runAt: FAR() }).where(and(eq(schema.jobs.customerId, customerId), eq(schema.jobs.status, "queued"), gt(schema.jobs.runAt, new Date(0)))).run();
  back(customerId);
}
