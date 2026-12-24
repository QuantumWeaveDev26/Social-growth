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
import { currentMonth, currentWeek } from "./format";
import { notify } from "./notify";
import { enqueue, generationHeldFor } from "./jobs";
import * as ads from "./metaAds";
import { trendsFor } from "./trends";
import { clientResearch } from "./research";
import { adIdeas, adProblems, clientClaims, competitorLines, OWN_FACTS } from "./adIdeas";
import { adInMeta, approvalValid, campaignWhatsapp, fileStamp, needsBuild, settingsFingerprint, whatsappChanged } from "./campaignApproval";
import { cityRadius, META_HELP, phoneForMeta, planProblems, webAddress } from "./metaLimits";
import { NOT_LINKED, notLinkedMessage, numbersIn, showNumber, whatsappForMeta } from "./whatsappNumber";

type StepFn = (s: string) => void;
export type Spec = {
  objective: ads.Objective; daily_budget_inr: number; start: string; end: string;
  locations: string[]; radius_km: number; age_min: number; age_max: number;
  website?: string; audience_note?: string; why?: string; client_approved_at?: string; approved_by?: string;
  approved_fingerprint?: string; // what exactly was approved (campaignApproval.ts)
  meta_files?: Record<string, string>; // ad id -> stamp of the file that was uploaded to Meta
  cost_usd?: number; // AI credit the draft used (writing + new images)
  meta_whatsapp?: string; // the number the ad set in Meta opens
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
export function startDraft(customerId: string, note = "", auto = false) {
  const row = db.insert(schema.campaigns).values({ customerId, month: currentMonth(), name: "New campaign", status: "drafting", spec: "{}", clientNote: note || null, auto }).returning().get();
  return row;
}

/** The openings from Market research a draft for this client would use now; empty without research. */
export function ideasFor(c: typeof schema.customers.$inferSelect, note = "") {
  const report = clientResearch(c);
  return report ? adIdeas(report, JSON.parse(c.details || "{}"), note) : [];
}

type DraftAd = { idea?: string | null; content_item_id?: string | null; visual_brief?: string; on_image_text?: string; primary_text: string; headline: string; description?: string };

/** Fixes ads that copy a competitor or promise something the client never said: one rewrite by the AI, then what still fails is left out. */
async function safeAds(c: typeof schema.customers.$inferSelect, list: DraftAd[], note: string, profileMd: string, step: StepFn) {
  const claims = `${c.businessName}\n${clientClaims(JSON.parse(c.details || "{}"), note)}`;
  const rows = c.nicheId ? db.select({ body: schema.competitorAds.body, title: schema.competitorAds.title }).from(schema.competitorAds).where(eq(schema.competitorAds.nicheId, c.nicheId)).all() : [];
  const check = {
    claims, known: profileMd, theirs: competitorLines(rows.flatMap((r) => [r.body || "", r.title || ""])),
    rivals: c.nicheId ? db.select({ name: schema.competitors.name }).from(schema.competitors).where(and(eq(schema.competitors.nicheId, c.nicheId), eq(schema.competitors.status, "on"))).all().map((r) => r.name) : [],
  };
  const problems = (a: DraftAd) => adProblems([a.primary_text, a.headline, a.description, a.content_item_id ? "" : a.on_image_text].filter(Boolean).join("\n"), check);
  const bad = list.map((a, i) => ({ i, a, why: problems(a) })).filter((x) => x.why.length);
  if (!bad.length) return { ads: list, costUsd: 0 };
  step("Fixing ads that promise too much");
  const { data, costUsd } = await chatJson<{ ads: Array<DraftAd & { n: number }> }>(
    `You correct Meta ads for a small Indian business. Each ad below breaks a rule. Rewrite only what is needed so it no longer does, keep the same idea and language, and use only the BUSINESS FACTS: no other numbers, prices, offers, deadlines or promises. primary_text 1-3 short lines, headline <= 40 chars, description <= 30 chars, on_image_text 3-8 words. Return JSON {"ads":[{"n","primary_text","headline","description","on_image_text"}]}.`,
    `${businessFacts(c)}\nADMIN NOTE: ${note || "none"}\n\nADS TO FIX:\n${JSON.stringify(bad.map((x) => ({ n: x.i, broken_rules: x.why, primary_text: x.a.primary_text, headline: x.a.headline, description: x.a.description, on_image_text: x.a.on_image_text })))}`,
  );
  const fixed = list.map((a, i) => {
    const f = bad.some((x) => x.i === i) ? (data.ads || []).find((x) => Number(x.n) === i) : null;
    return f ? { ...a, primary_text: f.primary_text || a.primary_text, headline: f.headline || a.headline, description: f.description ?? a.description, on_image_text: f.on_image_text ?? a.on_image_text } : a;
  });
  return { ads: fixed.filter((a) => !problems(a).length), costUsd };
}

/**
 * Job "campaign_draft": AI writes the plan and ad copy from the openings that seem to work for similar businesses,
 * picks existing posts/reels, makes new ad images where needed. The AI gets those openings as our own descriptions;
 * competitors' ad texts are never sent to it.
 */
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
  const note = camp.clientNote || "";
  const ideas = ideasFor(c, note);
  const trends = trendsFor(currentWeek(), d.industry);
  // a restarted worker runs an unfinished draft again
  db.delete(schema.campaignAds).where(eq(schema.campaignAds.campaignId, campaignId)).run();

  step("Planning the campaign");
  const kb = [knowledgeFor("month_plan"), kbGet("ads") ? `=== META ADS ===\n${kbGet("ads")}` : "", kbGet("creative") ? `=== CREATIVE ===\n${kbGet("creative")}` : ""].filter(Boolean).join("\n\n");
  const { data, costUsd } = await chatJson<{
    name: string; objective: ads.Objective; duration_days: number; locations: string[]; radius_km: number; age_min: number; age_max: number;
    audience_note: string; why: string;
    ads: DraftAd[];
  }>(
    `${kb}\n\nYou plan ONE Meta (Facebook + Instagram) ad campaign for a small Indian business, run by an agency on the client's ad account. Pick the objective that fits how this business gets customers: "whatsapp" (click-to-WhatsApp, the default when a WhatsApp number is supplied), "calls" (phone calls), "traffic" (only when there is a website/order link worth sending people to), "awareness" (new shop/launch reach). Choose 2-3 ads with DIFFERENT angles. For each ad either reuse a post/reel from the LIBRARY (give its id; prefer ones whose image already shows the product/offer clearly) or give a visual_brief (what a new 4:5 ad image should show, real Indian setting) plus 3-8 word on_image_text. Ad copy: primary_text 1-3 short lines (hook, one concrete reason, the action), headline <= 40 chars, description <= 30 chars. Locations: real cities they serve from the facts (max 3, whole cities and not areas inside one); radius_km is 17 to 80. Only use facts given; no invented offers, prices, numbers, guarantees or urgency. ${ideas.length ? `IDEAS lists ways of opening an ad that similar businesses use. Give each ad a different one, put its id in "idea" and make the first line of primary_text follow it, in this business's own words. Use null when none fits the facts. Never mention a competitor. ` : ""}Avoid repeating PREVIOUS CAMPAIGNS. Return JSON {"name","objective","duration_days","locations":[],"radius_km","age_min","age_max","audience_note","why","ads":[{"idea","content_item_id","visual_brief","on_image_text","primary_text","headline","description"}]}.\n\nBRAND PROFILE:\n${profile?.profileMd || ""}`,
    `${businessFacts(c)}\n\nAD BUDGET PER CAMPAIGN (paid by the client to Meta): ₹${allowance.budgetInr || 5000}\nADMIN NOTE: ${note || "none"}\n\nIDEAS:\n${ideas.map((x) => `- ${x.id}: ${x.tip} (${x.why})`).join("\n") || "none"}\n\nTRENDING NOW (only if it fits this business):\n${trends || "none supplied"}\n\nPREVIOUS CAMPAIGNS:\n${others.map((o) => `- ${o.name}: ${JSON.parse(o.spec).objective}`).join("\n") || "none"}\n\nLIBRARY (existing posts and reels):\n${library || "empty"}`,
  );
  const days = Math.min(30, Math.max(7, Number(data.duration_days) || 14));
  const total = allowance.budgetInr || 5000;
  const objective: ads.Objective = (["whatsapp", "calls", "traffic", "awareness"] as const).includes(data.objective) ? data.objective
    : d.whatsapp ? "whatsapp" : "calls";
  const s: Spec = {
    objective, daily_budget_inr: Math.max(100, Math.round(total / days)), start: istDay(2), end: istDay(2 + days - 1),
    locations: (data.locations || []).slice(0, 3), radius_km: cityRadius(data.radius_km),
    age_min: Math.max(18, Number(data.age_min) || 21), age_max: Math.min(65, Number(data.age_max) || 55),
    website: d.order_link || c.websiteUrl || undefined, audience_note: data.audience_note, why: data.why,
  };
  const safe = await safeAds(c, (data.ads || []).slice(0, 3), note, profile?.profileMd || "", step);
  s.cost_usd = costUsd + safe.costUsd;
  setCampaign(campaignId, { name: String(data.name || "Campaign").slice(0, 80), spec: JSON.stringify(s), step: null });
  if (!safe.ads.length) throw new Error("Every ad promised something this client hasn't told us, so none was kept. Add their prices, offers and strengths to the client's details, or write a short brief, then draft again");

  let i = 0;
  for (const a of safe.ads) {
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
      kind = "image"; source = img.engine === "openai" ? "ai" : "flow";
      s.cost_usd += img.costUsd;
      setCampaign(campaignId, { spec: JSON.stringify(s) });
    }
    db.insert(schema.campaignAds).values({
      campaignId, source, contentItemId: item?.id ?? null, mediaPath, kind,
      primaryText: a.primary_text, headline: String(a.headline || "").slice(0, 60), description: a.description ? String(a.description).slice(0, 60) : null,
      why: ideas.find((x) => x.id === a.idea)?.why || OWN_FACTS,
    }).run();
  }
  setCampaign(campaignId, { status: "draft", step: null, error: null });
  if (camp.auto) for (const a of db.select().from(schema.users).where(eq(schema.users.role, "admin")).all()) notify(null, {
    kind: "approvals_due", email: true, dedupeKey: `campaign_auto_draft:${campaignId}:${a.id}`, link: `/admin/customers/${c.id}`, cta: "Check the draft",
    title: `First ad campaign drafted for ${c.businessName}`, body: "It uses their market research. Check the ads, the budget and the dates, then send it to the client for approval. Nothing runs or spends until they approve and you click Go live.",
  }, a.id);
}

const AUTO_KEY = "auto_campaign_drafts";
/** Admin → client → Meta ad campaigns: draft every new client's first campaign without a click. Off until the team switches it on, because drafts use AI credit. */
export const autoDraftsOn = () => db.select().from(schema.kv).where(eq(schema.kv.key, AUTO_KEY)).get()?.value === "1";
export function setAutoDrafts(on: boolean) {
  const value = on ? "1" : "0";
  db.insert(schema.kv).values({ key: AUTO_KEY, value }).onConflictDoUpdate({ target: schema.kv.key, set: { value } }).run();
}

/** Daily: drafts the first campaign of each paying client who has market research and no campaign yet. Drafts only; people do the rest. */
export function autoFirstDrafts() {
  if (!autoDraftsOn()) return { drafted: 0, reason: "switched off" };
  let drafted = 0;
  for (const c of db.select().from(schema.customers).where(and(eq(schema.customers.status, "active"), isNotNull(schema.customers.nicheId))).all()) {
    if (generationHeldFor(c.id)) continue; // don't pile up drafts that would all spend at once on resume
    const sub = db.select({ status: schema.subscriptions.status }).from(schema.subscriptions).where(eq(schema.subscriptions.customerId, c.id)).get();
    if (sub?.status !== "active" || !campaignAllowance(c.id).included) continue;
    if (db.select({ id: schema.campaigns.id }).from(schema.campaigns).where(eq(schema.campaigns.customerId, c.id)).get()) continue;
    if (!ideasFor(c).length) continue;
    const row = startDraft(c.id, "", true);
    enqueue("campaign_draft", { campaignId: row.id }, { customerId: c.id });
    drafted++;
  }
  return { drafted };
}

/** Meta's keys for the plan's cities. A place Meta doesn't know stops here: leaving it out would show the ads all over India. */
async function citiesInMeta(s: Spec) {
  const out: Array<{ key: string; radiusKm: number }> = [];
  for (const loc of s.locations || []) {
    const hit = await ads.findCity(loc);
    if (!hit) throw new Error(`Meta doesn't know "${loc}" as a city. Use the name of the city itself, then ask the client to approve again`);
    if (!out.some((c) => c.key === hit.key)) out.push({ key: hit.key, radiusKm: s.radius_km });
  }
  return out;
}

/** What must be fixed before a client is asked to approve this campaign; [] when it is ready. */
export function campaignProblems(camp: typeof schema.campaigns.$inferSelect, items: Array<typeof schema.campaignAds.$inferSelect>) {
  const c = db.select({ details: schema.customers.details }).from(schema.customers).where(eq(schema.customers.id, camp.customerId)).get();
  return planProblems(spec(camp), JSON.parse(c?.details || "{}"), items, istDay(0));
}

/** The same check, plus looking the cities up in Meta when we can. The first problem in words, or null. */
export async function blockApproval(campaignId: string): Promise<string | null> {
  const camp = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)).get();
  if (!camp) return "campaign not found";
  const list = campaignProblems(camp, db.select().from(schema.campaignAds).where(eq(schema.campaignAds.campaignId, campaignId)).all());
  if (list.length) return list.join(" ");
  if (!ads.adsReady()) return null;
  try { await citiesInMeta(spec(camp)); return null; }
  catch (e) { return e instanceof ads.AdsError || !(e instanceof Error) || !e.message.startsWith("Meta doesn't know") ? null : e.message; } // Meta not answering is no reason to stop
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
  const whatsapp = campaignWhatsapp(camp);
  setCampaign(campaignId, { status: "creating", error: null });
  try {
    if (s.objective === "whatsapp") {
      if (!whatsapp) throw new Error(`${d.whatsapp ? `"${d.whatsapp}" doesn't look like one WhatsApp number` : "This client has no WhatsApp number"}. Put the number, with its country code, in their business details, then create the campaign again`);
      // never send people to another number than the one the client approved in the ad
      const other = items.flatMap((it) => numbersIn([it.primaryText, it.headline, it.description].join("\n"))).find((n) => n !== whatsapp && n !== whatsappForMeta(d.phone));
      if (other) throw new Error(`An ad shows the number ${showNumber(other)}, but the client's WhatsApp number is ${showNumber(whatsapp)}. Correct the ad or their business details, and send the campaign for approval again if the ad changes`);
    }
    // an approval may be a few days old, so a start date that has passed is fine here: the ads then start on Go live
    const today = istDay(0);
    const wrong = planProblems({ ...s, start: s.start < today && s.end > today ? today : s.start }, d, items, today);
    if (wrong.length) throw new Error(`Meta would refuse this campaign. ${wrong.join(" ")} After changing it, ask the client to approve it again.`);
    step("Checking the ad account");
    const acc = await ads.adAccountInfo(adAccount);
    if (acc.account_status !== 1) throw new Error(`The ad account isn't active in Meta (status ${acc.account_status}); the client may need to add a payment method or fix a restriction`);

    let campaignMetaId = camp.metaCampaignId;
    let adsetId = camp.metaAdsetId;
    const settings = settingsFingerprint(s);
    if (campaignMetaId && (s.meta_settings !== settings || whatsappChanged(camp))) {
      // the budget, dates, audience or WhatsApp number changed since it was built: leave the old one paused in Meta and build a new one
      step("Replacing the earlier version in Meta");
      await ads.setStatus(campaignMetaId, "PAUSED");
      campaignMetaId = null; adsetId = null;
      for (const it of items) { it.metaAdId = null; it.metaCreativeId = null; }
      db.update(schema.campaignAds).set({ metaAdId: null, metaCreativeId: null, metaStatus: null, metaIssues: null }).where(eq(schema.campaignAds.campaignId, campaignId)).run();
      setCampaign(campaignId, { metaCampaignId: null, metaAdsetId: null, metaStatus: null, metaIssues: null, insights: null });
    }
    const cityKeys = adsetId ? [] : await citiesInMeta(s);
    if (!campaignMetaId) {
      step("Creating the campaign (paused)");
      campaignMetaId = await ads.createCampaign(adAccount, { name: `BrandMint · ${camp.name}`, objective: s.objective, dailyBudgetInr: s.daily_budget_inr });
      s.meta_settings = settings;
      delete s.meta_whatsapp;
      setCampaign(campaignId, { metaCampaignId: campaignMetaId, spec: JSON.stringify(s) });
    }
    if (!adsetId) {
      step("Setting the audience and schedule");
      adsetId = await ads.createAdSet(adAccount, {
        campaignId: campaignMetaId, name: `${camp.name} · audience`, objective: s.objective, pageId: conn.pageId,
        whatsappNumber: whatsapp || undefined,
        start: s.start, end: s.end, cityKeys, ageMin: s.age_min, ageMax: s.age_max, instagram: !!conn.igUserId,
      }).catch(async (e) => {
        if (!whatsapp || !(e instanceof ads.AdsError) || !NOT_LINKED.includes(e.subcode ?? 0)) throw e;
        const known = await ads.pageWhatsapp(adAccount, conn.pageId!);
        throw new Error(notLinkedMessage({
          number: whatsapp, pageName: conn.pageName || "of this client", onPage: whatsappForMeta(known.onPage),
          usedBefore: known.usedBefore.map(whatsappForMeta).filter((n): n is string => !!n),
        }));
      });
      if (whatsapp) s.meta_whatsapp = whatsapp;
      setCampaign(campaignId, { metaAdsetId: adsetId, spec: JSON.stringify(s) });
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
          link: webAddress(s.website) || undefined, phone: phoneForMeta(d.phone), primaryText: it.primaryText || "", headline: it.headline || "", description: it.description || undefined,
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
    const help = e instanceof ads.AdsError ? META_HELP[e.subcode ?? 0] || META_HELP[e.code ?? 0] : null;
    const msg = help ? help : e instanceof ads.AdsError ? `${e.userTitle ? `${e.userTitle}: ` : ""}${e.message}${e.code ? ` (Meta code ${e.code}${e.subcode ? `/${e.subcode}` : ""})` : ""}` : String(e instanceof Error ? e.message : e);
    setCampaign(campaignId, { status: "error", error: msg.slice(0, 600), step: null });
    throw new Error(msg);
  }
}

/** Job "campaign_live": switches campaign, ad set and ads ACTIVE. Only for client-approved campaigns. */
export async function goLive(campaignId: string) {
  const camp = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)).get();
  if (!camp?.metaCampaignId || !camp.metaAdsetId) throw new Error("Create the campaign in Meta first");
  const items = db.select().from(schema.campaignAds).where(eq(schema.campaignAds.campaignId, campaignId)).all();
  if (!approvalValid(camp, items)) throw new Error("The client hasn't approved this version of the campaign. Send it to them for approval first");
  if (!items.length || needsBuild(camp, items)) throw new Error(whatsappChanged(camp) ? "The client's WhatsApp number changed after this campaign was created in Meta. Create it in Meta again, then go live" : "The campaign changed after it was created in Meta. Create it in Meta again, then go live");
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
