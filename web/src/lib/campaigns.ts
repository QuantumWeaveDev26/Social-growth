/**
 * Meta ad campaigns for clients: AI draft -> client approval -> created PAUSED in the client's ad account
 * -> admin switches it live -> daily status + results sync. See schema.campaigns for the lifecycle.
 */
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { chatJson, generateImage } from "./ai";
import { businessFacts } from "./engine";
import { knowledgeFor, kbGet } from "./knowledge";
import { saveFile, readFile } from "./storage";
import { currentMonth } from "./format";
import { notify } from "./notify";
import * as ads from "./metaAds";
import { adInMeta, approvalValid, fileStamp, needsBuild, settingsFingerprint } from "./campaignApproval";

type StepFn = (s: string) => void;
export type Spec = {
  objective: ads.Objective; daily_budget_inr: number; start: string; end: string;
  locations: string[]; radius_km: number; age_min: number; age_max: number;
  website?: string; audience_note?: string; why?: string; client_approved_at?: string; approved_by?: string;
  approved_fingerprint?: string; // what exactly was approved (campaignApproval.ts)
  meta_files?: Record<string, string>; // ad id -> stamp of the file that was uploaded to Meta
  meta_settings?: string; // fingerprint of the settings the campaign was built with in Meta
};
export const OBJECTIVES: Record<ads.Objective, string> = {
  whatsapp: "WhatsApp messages", calls: "Phone calls", traffic: "Website visits", awareness: "Reach (awareness)",
};
export const STATUS_LABEL: Record<string, string> = {
  drafting: "AI is drafting", draft: "Draft", client_review: "With client for approval", changes_requested: "Client asked for changes",
  approved: "Approved by client", creating: "Creating in Meta (paused)", in_meta: "In Meta, paused", live: "Live",
  paused: "Paused", ended: "Ended", error: "Error",
};

const spec = (c: { spec: string }) => JSON.parse(c.spec || "{}") as Spec;
const setCampaign = (id: string, v: Partial<typeof schema.campaigns.$inferInsert>) =>
  db.update(schema.campaigns).set({ ...v, updatedAt: new Date() }).where(eq(schema.campaigns.id, id)).run();
const istDay = (offsetDays: number) => new Date(Date.now() + 5.5 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10);

export function adAccountOf(customerId: string) {
  const c = db.select({ details: schema.customers.details }).from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  return (JSON.parse(c?.details || "{}").ad_account_id as string | undefined) || null;
}
/** by "auto" = picked by the certain-match rule (adAccounts.ts), "team" = chosen or cleared by a person, which auto never overrides. */
export function setAdAccount(customerId: string, adAccountId: string | null, by: "auto" | "team" = "team") {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  if (!c) return;
  const d = JSON.parse(c.details || "{}");
  const before = d.ad_account_id as string | undefined;
  if (adAccountId) d.ad_account_id = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId.replace(/\D/g, "")}`;
  else delete d.ad_account_id;
  d.ad_account_by = by;
  db.update(schema.customers).set({ details: JSON.stringify(d) }).where(eq(schema.customers.id, customerId)).run();
  if (!before || before === d.ad_account_id) return;
  // campaigns built in the old account must be built again in the new one before they can go live
  for (const camp of db.select().from(schema.campaigns).where(and(eq(schema.campaigns.customerId, customerId), isNotNull(schema.campaigns.metaCampaignId))).all()) {
    const s = spec(camp);
    delete s.meta_settings;
    setCampaign(camp.id, { spec: JSON.stringify(s) });
  }
}

/** Campaigns included in the client's plan per month, and how many this month has used. */
export function campaignAllowance(customerId: string, month = currentMonth()) {
  const sub = db.select().from(schema.subscriptions).where(eq(schema.subscriptions.customerId, customerId)).get();
  const plan = sub ? db.select().from(schema.plans).where(eq(schema.plans.id, sub.planId)).get() : null;
  const used = db.select({ id: schema.campaigns.id }).from(schema.campaigns)
    .where(and(eq(schema.campaigns.customerId, customerId), eq(schema.campaigns.month, month))).all().length;
  return { included: plan?.campaigns ?? 0, budgetInr: plan?.adBudgetInr ?? 0, used };
}

/** Starts a campaign row the AI fills in (job campaign_draft). */
export function startDraft(customerId: string, note = "") {
  const row = db.insert(schema.campaigns).values({ customerId, month: currentMonth(), name: "New campaign", status: "drafting", spec: "{}", clientNote: note || null }).returning().get();
  return row;
}

/** Job "campaign_draft": AI writes the plan and ad copy, picks existing posts/reels, makes new ad images in Flow where needed. */
export async function draftCampaign(campaignId: string, jobStep: StepFn = () => {}) {
  const step = (m: string) => { jobStep(m); setCampaign(campaignId, { step: m }); };
  const camp = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)).get();
  if (!camp) throw new Error("campaign not found");
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, camp.customerId)).get()!;
  const profile = db.select().from(schema.brandProfiles).where(eq(schema.brandProfiles.customerId, c.id)).all().sort((a, b) => b.version - a.version)[0];
  const allowance = campaignAllowance(c.id, camp.month);
  const others = db.select({ name: schema.campaigns.name, spec: schema.campaigns.spec }).from(schema.campaigns)
    .where(and(eq(schema.campaigns.customerId, c.id), inArray(schema.campaigns.status, ["client_review", "approved", "in_meta", "live", "paused", "ended"]))).orderBy(desc(schema.campaigns.createdAt)).limit(5).all();
  const content = db.select().from(schema.contentItems)
    .where(and(eq(schema.contentItems.customerId, c.id), isNotNull(schema.contentItems.mediaPath), inArray(schema.contentItems.status, ["approved", "scheduled", "published", "awaiting_approval", "ready_draft"])))
    .orderBy(desc(schema.contentItems.updatedAt)).limit(30).all();
  const library = content.map((it) => {
    const b = JSON.parse(it.brief || "{}"), cp = JSON.parse(it.copy || "{}");
    return `- id ${it.id} · ${it.type} · ${it.status} · ${b.topic || b.title || b.file || ""} · "${String(cp.on_image_text || cp.cover_text || "").slice(0, 60)}" · caption: ${String(cp.instagram_caption || "").slice(0, 140).replace(/\n/g, " ")}`;
  }).join("\n");
  const d = JSON.parse(c.details || "{}");

  step("Planning the campaign");
  const kb = [knowledgeFor("month_plan"), kbGet("ads") ? `=== META ADS ===\n${kbGet("ads")}` : "", kbGet("creative") ? `=== CREATIVE ===\n${kbGet("creative")}` : ""].filter(Boolean).join("\n\n");
  const { data, costUsd } = await chatJson<{
    name: string; objective: ads.Objective; duration_days: number; locations: string[]; radius_km: number; age_min: number; age_max: number;
    audience_note: string; why: string;
    ads: Array<{ content_item_id?: string | null; visual_brief?: string; on_image_text?: string; primary_text: string; headline: string; description?: string }>;
  }>(
    `${kb}\n\nYou plan ONE Meta (Facebook + Instagram) ad campaign for a small Indian business, run by an agency on the client's ad account. Pick the objective that fits how this business gets customers: "whatsapp" (click-to-WhatsApp, the default when a WhatsApp number is supplied), "calls" (phone calls), "traffic" (only when there is a website/order link worth sending people to), "awareness" (new shop/launch reach). Choose 2-3 ads with DIFFERENT angles. For each ad either reuse a post/reel from the LIBRARY (give its id; prefer ones whose image already shows the product/offer clearly) or give a visual_brief (what a new 4:5 ad image should show, real Indian setting) plus 3-8 word on_image_text. Ad copy: primary_text 1-3 short lines (hook, one concrete reason, the action), headline <= 40 chars, description <= 30 chars. Locations: real cities/areas they serve from the facts (max 3). Only use facts given; no invented offers, prices, guarantees or urgency. Avoid repeating PREVIOUS CAMPAIGNS. Return JSON {"name","objective","duration_days","locations":[],"radius_km","age_min","age_max","audience_note","why","ads":[{"content_item_id","visual_brief","on_image_text","primary_text","headline","description"}]}.\n\nBRAND PROFILE:\n${profile?.profileMd || ""}`,
    `${businessFacts(c)}\n\nAD BUDGET PER CAMPAIGN (paid by the client to Meta): ₹${allowance.budgetInr || 5000}\nADMIN NOTE: ${camp.clientNote || "none"}\nPREVIOUS CAMPAIGNS:\n${others.map((o) => `- ${o.name}: ${JSON.parse(o.spec).objective}`).join("\n") || "none"}\n\nLIBRARY (existing posts and reels):\n${library || "empty"}`,
  );
  const days = Math.min(30, Math.max(7, Number(data.duration_days) || 14));
  const total = allowance.budgetInr || 5000;
  const objective: ads.Objective = (["whatsapp", "calls", "traffic", "awareness"] as const).includes(data.objective) ? data.objective
    : d.whatsapp ? "whatsapp" : "calls";
  const s: Spec = {
    objective, daily_budget_inr: Math.max(100, Math.round(total / days)), start: istDay(2), end: istDay(2 + days - 1),
    locations: (data.locations || []).slice(0, 3), radius_km: Math.min(40, Math.max(3, Number(data.radius_km) || 15)),
    age_min: Math.max(18, Number(data.age_min) || 21), age_max: Math.min(65, Number(data.age_max) || 55),
    website: d.order_link || c.websiteUrl || undefined, audience_note: data.audience_note, why: data.why,
  };
  setCampaign(campaignId, { name: String(data.name || "Campaign").slice(0, 80), spec: JSON.stringify(s), step: null });

  let i = 0;
  for (const a of (data.ads || []).slice(0, 3)) {
    i++;
    const item = a.content_item_id ? content.find((x) => x.id === a.content_item_id) : null;
    let mediaPath = item?.mediaPath || null;
    let kind: "image" | "video" = mediaPath?.match(/\.(mp4|mov)$/i) ? "video" : "image";
    let source = "content";
    if (!mediaPath) {
      step(`Making ad image ${i} in Google Flow`);
      const img = await generateImage(
        `${a.visual_brief || a.headline}. A Meta feed ad image, vertical 4:5, realistic photo of this business's real world (Indian context), one clear subject, ${a.on_image_text ? `the words "${a.on_image_text}" in a bold clean sans-serif in the top third, ` : ""}clean space for the text, brand colours as accents, no other text, no fake logos, no prices unless given, no watermark.`,
        "4:5",
      );
      mediaPath = saveFile(`${c.id}/campaigns/${campaignId}/ad${i}-${Date.now()}.png`, img.png);
      kind = "image"; source = "flow";
    }
    db.insert(schema.campaignAds).values({
      campaignId, source, contentItemId: item?.id ?? null, mediaPath, kind,
      primaryText: a.primary_text, headline: String(a.headline || "").slice(0, 60), description: a.description ? String(a.description).slice(0, 60) : null,
    }).run();
  }
  setCampaign(campaignId, { status: "draft", step: null, error: null });
  void costUsd;
}

/** Job "campaign_create": builds the campaign in the client's ad account, everything PAUSED. Resumable. */
export async function createInMeta(campaignId: string, jobStep: StepFn = () => {}) {
  const step = (m: string) => { jobStep(m); setCampaign(campaignId, { step: m }); };
  const camp = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)).get();
  if (!camp) throw new Error("campaign not found");
  const s = spec(camp);
  const adAccount = adAccountOf(camp.customerId);
  if (!adAccount) throw new Error("No ad account set for this client");
  const conn = db.select().from(schema.metaConnections).where(eq(schema.metaConnections.customerId, camp.customerId)).get();
  if (!conn?.pageId) throw new Error("This client's Facebook Page isn't connected");
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, camp.customerId)).get()!;
  const d = JSON.parse(c.details || "{}");
  const items = db.select().from(schema.campaignAds).where(eq(schema.campaignAds.campaignId, campaignId)).all();
  if (!items.length) throw new Error("Add at least one ad creative first");
  setCampaign(campaignId, { status: "creating", error: null });
  try {
    step("Checking the ad account");
    const acc = await ads.adAccountInfo(adAccount);
    if (acc.account_status !== 1) throw new Error(`The ad account isn't active in Meta (status ${acc.account_status}); the client may need to add a payment method or fix a restriction`);

    let campaignMetaId = camp.metaCampaignId;
    let adsetId = camp.metaAdsetId;
    const settings = settingsFingerprint(s);
    if (campaignMetaId && s.meta_settings !== settings) {
      // the budget, dates or audience changed since it was built: leave the old one paused in Meta and build a new one
      step("Replacing the earlier version in Meta");
      await ads.setStatus(campaignMetaId, "PAUSED");
      campaignMetaId = null; adsetId = null;
      for (const it of items) { it.metaAdId = null; it.metaCreativeId = null; }
      db.update(schema.campaignAds).set({ metaAdId: null, metaCreativeId: null, metaStatus: null, metaIssues: null }).where(eq(schema.campaignAds.campaignId, campaignId)).run();
      setCampaign(campaignId, { metaCampaignId: null, metaAdsetId: null, metaStatus: null, metaIssues: null, insights: null });
    }
    if (!campaignMetaId) {
      step("Creating the campaign (paused)");
      campaignMetaId = await ads.createCampaign(adAccount, { name: `BrandMint · ${camp.name}`, objective: s.objective, dailyBudgetInr: s.daily_budget_inr });
      s.meta_settings = settings;
      setCampaign(campaignId, { metaCampaignId: campaignMetaId, spec: JSON.stringify(s) });
    }
    if (!adsetId) {
      step("Setting the audience and schedule");
      const cityKeys: Array<{ key: string; radiusKm?: number }> = [];
      for (const loc of s.locations || []) {
        const hit = await ads.findCity(loc).catch(() => null);
        if (hit) cityKeys.push({ key: hit.key, radiusKm: s.radius_km });
      }
      adsetId = await ads.createAdSet(adAccount, {
        campaignId: campaignMetaId, name: `${camp.name} · audience`, objective: s.objective, pageId: conn.pageId,
        whatsappNumber: d.whatsapp ? String(d.whatsapp).replace(/[^\d+]/g, "") : undefined,
        start: s.start, end: s.end, cityKeys, ageMin: s.age_min, ageMax: s.age_max, instagram: !!conn.igUserId,
      });
      setCampaign(campaignId, { metaAdsetId: adsetId });
    }
    let n = 0;
    for (const it of items) {
      n++;
      if (adInMeta(s, it)) continue;
      const stamp = fileStamp(it.mediaPath);
      if (s.meta_files?.[it.id] !== stamp) it.metaCreativeId = null; // the image or video was replaced since the last upload
      step(`Uploading ad ${n} of ${items.length}`);
      let creativeId = it.metaCreativeId;
      if (!creativeId) {
        const buf = readFile(it.mediaPath);
        let imageHash: string | undefined, videoId: string | undefined, videoThumb: string | null = null;
        if (it.kind === "video") ({ videoId, thumb: videoThumb } = await ads.uploadVideo(adAccount, buf, `${camp.name}-${n}`));
        else {
          const sharp = (await import("sharp")).default;
          imageHash = await ads.uploadImage(adAccount, await sharp(buf).jpeg({ quality: 92 }).toBuffer());
        }
        creativeId = await ads.createCreative(adAccount, {
          name: `${camp.name} · ad ${n}`, pageId: conn.pageId, igUserId: conn.igUserId, objective: s.objective,
          link: s.website, phone: d.phone, primaryText: it.primaryText || "", headline: it.headline || "", description: it.description || undefined,
          imageHash, videoId, videoThumb,
        });
        db.update(schema.campaignAds).set({ metaCreativeId: creativeId }).where(eq(schema.campaignAds.id, it.id)).run();
      }
      const adId = await ads.createAd(adAccount, { name: `${camp.name} · ad ${n}`, adsetId, creativeId });
      db.update(schema.campaignAds).set({ metaAdId: adId, metaStatus: "PAUSED" }).where(eq(schema.campaignAds.id, it.id)).run();
      s.meta_files = { ...s.meta_files, [it.id]: stamp };
      setCampaign(campaignId, { spec: JSON.stringify(s) });
    }
    setCampaign(campaignId, { status: "in_meta", metaStatus: "PAUSED", step: null });
  } catch (e) {
    const msg = e instanceof ads.AdsError ? `${e.userTitle ? `${e.userTitle}: ` : ""}${e.message}${e.code ? ` (Meta code ${e.code}${e.subcode ? `/${e.subcode}` : ""})` : ""}` : String(e instanceof Error ? e.message : e);
    setCampaign(campaignId, { status: "error", error: msg.slice(0, 600), step: null });
    throw e;
  }
}

/** Job "campaign_live": switches campaign, ad set and ads ACTIVE. Only for client-approved campaigns. */
export async function goLive(campaignId: string) {
  const camp = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)).get();
  if (!camp?.metaCampaignId || !camp.metaAdsetId) throw new Error("Create the campaign in Meta first");
  const items = db.select().from(schema.campaignAds).where(eq(schema.campaignAds.campaignId, campaignId)).all();
  if (!approvalValid(camp, items)) throw new Error("The client hasn't approved this version of the campaign. Send it to them for approval first");
  if (!items.length || needsBuild(camp, items)) throw new Error("The campaign changed after it was created in Meta. Create it in Meta again, then go live");
  // ads that were edited or removed here may still be switched on inside the paused campaign
  const keep = new Set(items.map((it) => it.metaAdId));
  for (const a of await ads.campaignAdIds(camp.metaCampaignId)) if (!keep.has(a)) await ads.setStatus(a, "PAUSED");
  for (const it of items) if (it.metaAdId) await ads.setStatus(it.metaAdId, "ACTIVE");
  await ads.setStatus(camp.metaAdsetId, "ACTIVE");
  await ads.setStatus(camp.metaCampaignId, "ACTIVE");
  setCampaign(campaignId, { status: "live", metaStatus: "IN_REVIEW", error: null, step: null });
  notify(camp.customerId, { kind: "welcome", email: true, dedupeKey: `campaign_live:${campaignId}`, link: "/app/campaigns", cta: "See your campaign", title: `Your ad campaign "${camp.name}" is going live`, body: "Meta is reviewing the ads now (usually within a day). Once approved they start running on Facebook and Instagram, and you'll see results on your Campaigns page." });
}

export async function pauseInMeta(campaignId: string) {
  const camp = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)).get();
  if (!camp?.metaCampaignId) throw new Error("Not in Meta");
  await ads.setStatus(camp.metaCampaignId, "PAUSED");
  setCampaign(campaignId, { status: "paused", metaStatus: "PAUSED" });
}

/** Job "campaign_sync": Meta status, review feedback and results for one campaign (or all running ones). */
export async function syncCampaign(campaignId: string) {
  const camp = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)).get();
  if (!camp?.metaCampaignId) return;
  const st = await ads.objectStatus(camp.metaCampaignId);
  const items = db.select().from(schema.campaignAds).where(eq(schema.campaignAds.campaignId, campaignId)).all();
  const issues: string[] = (st.issues_info || []).map((i) => i.error_summary || i.error_message || "").filter(Boolean);
  for (const it of items) {
    if (!it.metaAdId) continue;
    const a = await ads.adStatus(it.metaAdId).catch(() => null);
    if (!a) continue;
    const fb = a.ad_review_feedback?.global ? Object.entries(a.ad_review_feedback.global).map(([k, v]) => `${k}: ${v}`).join("; ") : "";
    const iss = [fb, ...(a.issues_info || []).map((i) => i.error_summary || i.error_message || "")].filter(Boolean).join("; ");
    db.update(schema.campaignAds).set({ metaStatus: a.effective_status || null, metaIssues: iss || null }).where(eq(schema.campaignAds.id, it.id)).run();
    if (iss) issues.push(iss);
  }
  const insights = await ads.campaignInsights(camp.metaCampaignId).catch(() => null);
  const eff = st.effective_status || null;
  const ended = camp.status === "live" && spec(camp).end && spec(camp).end < istDay(0) ? { status: "ended" } : {};
  setCampaign(campaignId, { metaStatus: eff, metaIssues: issues.join(" | ").slice(0, 1000) || null, insights: insights ? JSON.stringify(insights) : camp.insights, ...ended });
}

export async function syncAllCampaigns() {
  const rows = db.select({ id: schema.campaigns.id }).from(schema.campaigns).where(inArray(schema.campaigns.status, ["in_meta", "live", "paused"])).all();
  let n = 0;
  for (const r of rows) { try { await syncCampaign(r.id); n++; } catch (e) { console.error("campaign sync", r.id, e instanceof Error ? e.message : e); } }
  return { synced: n };
}
