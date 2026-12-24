/**
 * Meta Marketing API calls for client ad campaigns.
 *
 * Token: Admin → Settings "Meta ads token" (a system-user token from the business portfolio that has
 * partner access to the client's ad account, Page and Instagram, with ads_management + pages_manage_ads),
 * falling back to META_SYSTEM_USER_TOKEN. Later each client can connect once with Facebook Login for
 * Business and we store a per-client business token instead.
 *
 * Everything is created PAUSED. Only goLive() switches objects to ACTIVE.
 */
import { advantageAudience } from "./metaLimits";
import { getSetting } from "./secrets";

const V = () => process.env.META_GRAPH_VERSION || "v23.0";
const GRAPH = () => `https://graph.facebook.com/${V()}`;
export const adsToken = () => getSetting("META_ADS_TOKEN") || (process.env.META_SYSTEM_USER_TOKEN || "").trim();
export const adsReady = () => !!adsToken();

export class AdsError extends Error {
  constructor(message: string, public code?: number, public subcode?: number, public userTitle?: string) { super(message); }
}

type Params = Record<string, unknown>;
const enc = (p: Params) => {
  const f = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null) f.set(k, typeof v === "string" ? v : JSON.stringify(v));
  return f;
};

export async function graph<T = Record<string, unknown>>(path: string, params: Params = {}, method: "GET" | "POST" | "DELETE" = "GET"): Promise<T> {
  const token = adsToken();
  if (!token) throw new AdsError("No Meta ads token: add it in Admin → Settings");
  const q = enc({ ...params, access_token: token });
  const url = `${GRAPH()}/${path.replace(/^\//, "")}`;
  const res = method === "GET"
    ? await fetch(`${url}?${q}`, { signal: AbortSignal.timeout(60_000) })
    : await fetch(url, { method, body: q, signal: AbortSignal.timeout(120_000) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) {
    const e = j.error || {};
    throw new AdsError(e.error_user_msg || e.message || `Meta returned ${res.status}`, e.code, e.error_subcode, e.error_user_title);
  }
  return j as T;
}

const act = (id: string) => (id.startsWith("act_") ? id : `act_${id.replace(/\D/g, "")}`);

const NEEDED = ["ads_management", "ads_read", "pages_manage_ads", "pages_show_list", "pages_read_engagement", "business_management"];

/** Permissions the ads token still lacks, and the Meta app and system user it was made with (read only, never the token). */
export async function adsTokenCheck() {
  const [perms, me, app] = await Promise.all([
    graph<{ data: Array<{ permission: string; status: string }> }>("me/permissions", { limit: 200 }),
    graph<{ name?: string }>("me", { fields: "name" }).catch(() => null),
    graph<{ name?: string }>("app", { fields: "name" }).catch(() => null),
  ]);
  const granted = new Set(perms.data.filter((p) => p.status === "granted").map((p) => p.permission));
  return { missing: NEEDED.filter((p) => !granted.has(p)), madeWith: `system user ${me?.name || "unknown"}, app ${app?.name || "unknown"}` };
}

export type AdAccount = {
  id: string; name: string; account_status: number; currency: string; business?: { id: string; name: string };
  /** Pages this account has advertised so far; null when Meta didn't give the full list. */
  promotedPages: string[] | null;
};
type RawAccount = Omit<AdAccount, "promotedPages"> & { promote_pages?: { data: Array<{ id: string }>; paging?: { next?: string } } };

/** Every ad account shared with the token (read only). */
export async function listAdAccounts(): Promise<AdAccount[]> {
  const base = "id,name,account_status,currency,business{id,name}";
  const all = async (fields: string, limit: number) => {
    const out: RawAccount[] = [];
    let after: string | undefined;
    do {
      const r = await graph<{ data: RawAccount[]; paging?: { next?: string; cursors?: { after?: string } } }>("me/adaccounts", { fields, limit, after });
      out.push(...r.data);
      after = r.paging?.next ? r.paging.cursors?.after : undefined;
    } while (after);
    return out;
  };
  let rows: RawAccount[];
  try { rows = await all(`${base},promote_pages.limit(50){id}`, 50); }
  catch (e) {
    if (e instanceof AdsError && e.code === 190) throw e; // the token itself is bad
    rows = await all(base, 100); // the list still helps without the advertised Pages
  }
  return rows.map(({ promote_pages: p, ...a }) => ({ ...a, promotedPages: p && !p.paging?.next ? p.data.map((x) => x.id) : null }));
}

export async function adAccountInfo(adAccountId: string) {
  return graph<{ id: string; name: string; account_status: number; currency: string; funding_source_details?: unknown; disable_reason?: number }>(
    act(adAccountId), { fields: "id,name,account_status,currency,funding_source_details,disable_reason" });
}

/** City lookup for targeting (India by default). Returns Meta's location keys. */
export async function findCity(q: string, country = "IN") {
  const r = await graph<{ data: Array<{ key: string; name: string; region?: string; type: string; country_code: string }> }>(
    "search", { type: "adgeolocation", q, location_types: ["city"], country_code: country, limit: 5 });
  return r.data[0] || null;
}

export async function uploadImage(adAccountId: string, png: Buffer) {
  const r = await graph<{ images: Record<string, { hash: string }> }>(`${act(adAccountId)}/adimages`, { bytes: png.toString("base64") }, "POST");
  const first = Object.values(r.images || {})[0];
  if (!first?.hash) throw new AdsError("Meta didn't return an image hash");
  return first.hash;
}

/** Uploads a video (multipart) and waits until Meta has processed it. */
export async function uploadVideo(adAccountId: string, mp4: Buffer, name: string) {
  const token = adsToken();
  const form = new FormData();
  form.set("access_token", token);
  form.set("name", name);
  form.set("source", new Blob([new Uint8Array(mp4)], { type: "video/mp4" }), `${name}.mp4`);
  const res = await fetch(`https://graph-video.facebook.com/${V()}/${act(adAccountId)}/advideos`, { method: "POST", body: form, signal: AbortSignal.timeout(600_000) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error || !j.id) throw new AdsError(j.error?.message || `Video upload failed (${res.status})`, j.error?.code);
  for (let i = 0; i < 60; i++) {
    const s = await graph<{ status?: { video_status?: string }; picture?: string }>(j.id, { fields: "status,picture" });
    if (s.status?.video_status === "ready") return { videoId: j.id as string, thumb: s.picture || null };
    if (s.status?.video_status === "error") throw new AdsError("Meta couldn't process the video");
    await new Promise((r) => setTimeout(r, 10_000));
  }
  throw new AdsError("Meta is still processing the video after 10 minutes");
}

export type Objective = "whatsapp" | "traffic" | "awareness" | "calls";

/** The WhatsApp numbers Meta knows for a Page: the one on the Page and those its earlier ads in this account used. Read only; what Meta won't tell stays empty. */
export async function pageWhatsapp(adAccountId: string, pageId: string) {
  const [page, sets] = await Promise.all([
    graph<{ whatsapp_number?: string }>(pageId, { fields: "whatsapp_number" }).catch(() => null),
    graph<{ data: Array<{ promoted_object?: { page_id?: string; whatsapp_phone_number?: string } }> }>(`${act(adAccountId)}/adsets`, { fields: "promoted_object", limit: 100 }).catch(() => null),
  ]);
  const used = (sets?.data || []).map((x) => x.promoted_object).filter((p) => p?.page_id === pageId && p.whatsapp_phone_number).map((p) => p!.whatsapp_phone_number!);
  return { onPage: page?.whatsapp_number || null, usedBefore: [...new Set(used)] };
}

/** Campaign with a campaign-level daily budget (Advantage campaign budget), created PAUSED. */
export async function createCampaign(adAccountId: string, o: { name: string; objective: Objective; dailyBudgetInr: number }) {
  const objective = o.objective === "traffic" ? "OUTCOME_TRAFFIC" : o.objective === "awareness" ? "OUTCOME_AWARENESS" : "OUTCOME_ENGAGEMENT";
  const r = await graph<{ id: string }>(`${act(adAccountId)}/campaigns`, {
    name: o.name, objective, status: "PAUSED", special_ad_categories: [],
    daily_budget: Math.round(o.dailyBudgetInr * 100), // in paise for INR accounts
    bid_strategy: "LOWEST_COST_WITHOUT_CAP",
  }, "POST");
  return r.id;
}

export async function createAdSet(adAccountId: string, o: {
  campaignId: string; name: string; objective: Objective; pageId: string; whatsappNumber?: string; start?: string; end?: string;
  cityKeys: Array<{ key: string; radiusKm: number }>; ageMin: number; ageMax: number; instagram: boolean;
}) {
  const geo = o.cityKeys.length
    ? { cities: o.cityKeys.map((c) => ({ key: c.key, radius: c.radiusKm, distance_unit: "kilometer" })) }
    : { countries: ["IN"] };
  const targeting = {
    geo_locations: geo, age_min: o.ageMin, age_max: o.ageMax,
    targeting_automation: { advantage_audience: advantageAudience(o.ageMin, o.ageMax) ? 1 : 0 },
    publisher_platforms: o.instagram ? ["facebook", "instagram"] : ["facebook"],
  };
  const base: Params = {
    name: o.name, campaign_id: o.campaignId, status: "PAUSED", billing_event: "IMPRESSIONS", targeting,
    start_time: o.start && Date.parse(`${o.start}T00:00:00+05:30`) > Date.now() ? new Date(`${o.start}T00:00:00+05:30`).toISOString() : undefined,
    end_time: o.end ? new Date(`${o.end}T23:59:00+05:30`).toISOString() : undefined,
  };
  if (o.objective === "whatsapp") Object.assign(base, { destination_type: "WHATSAPP", optimization_goal: "CONVERSATIONS", promoted_object: { page_id: o.pageId, ...(o.whatsappNumber ? { whatsapp_phone_number: o.whatsappNumber } : {}) } });
  else if (o.objective === "calls") Object.assign(base, { destination_type: "PHONE_CALL", optimization_goal: "QUALITY_CALL", promoted_object: { page_id: o.pageId } });
  else if (o.objective === "traffic") Object.assign(base, { destination_type: "WEBSITE", optimization_goal: "LINK_CLICKS", promoted_object: { page_id: o.pageId } });
  else Object.assign(base, { optimization_goal: "REACH", promoted_object: { page_id: o.pageId } });
  const r = await graph<{ id: string }>(`${act(adAccountId)}/adsets`, base, "POST");
  return r.id;
}

export async function createCreative(adAccountId: string, o: {
  name: string; pageId: string; igUserId?: string | null; objective: Objective; link?: string; phone?: string | null; // phone: country code and digits
  primaryText: string; headline: string; description?: string; imageHash?: string; videoId?: string; videoThumb?: string | null;
}) {
  const cta = o.objective === "whatsapp" ? { type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP" } }
    : o.objective === "calls" ? { type: "CALL_NOW", value: { link: `tel:+${o.phone || ""}` } }
    : { type: "LEARN_MORE", value: { link: o.link } };
  const link = o.objective === "whatsapp" ? "https://api.whatsapp.com/send" : o.objective === "calls" ? `https://www.facebook.com/${o.pageId}` : (o.link || "");
  const spec: Record<string, unknown> = { page_id: o.pageId, ...(o.igUserId ? { instagram_user_id: o.igUserId } : {}) };
  if (o.videoId) spec.video_data = { video_id: o.videoId, image_url: o.videoThumb || undefined, message: o.primaryText, title: o.headline, link_description: o.description || undefined, call_to_action: cta };
  else spec.link_data = { image_hash: o.imageHash, link, message: o.primaryText, name: o.headline, description: o.description || undefined, call_to_action: cta };
  const r = await graph<{ id: string }>(`${act(adAccountId)}/adcreatives`, { name: o.name, object_story_spec: spec }, "POST");
  return r.id;
}

export async function createAd(adAccountId: string, o: { name: string; adsetId: string; creativeId: string }) {
  const r = await graph<{ id: string }>(`${act(adAccountId)}/ads`, { name: o.name, adset_id: o.adsetId, creative: { creative_id: o.creativeId }, status: "PAUSED" }, "POST");
  return r.id;
}

export const setStatus = (objectId: string, status: "ACTIVE" | "PAUSED") => graph(objectId, { status }, "POST");

/** Ids of every ad inside a campaign in Meta (all pages). */
export async function campaignAdIds(campaignId: string) {
  const ids: string[] = [];
  let after: string | undefined;
  do {
    const r = await graph<{ data: Array<{ id: string }>; paging?: { next?: string; cursors?: { after?: string } } }>(`${campaignId}/ads`, { fields: "id", limit: 100, after });
    ids.push(...r.data.map((a) => a.id));
    after = r.paging?.next ? r.paging.cursors?.after : undefined;
  } while (after);
  return ids;
}

export async function objectStatus(objectId: string) {
  return graph<{ effective_status?: string; issues_info?: Array<{ error_message?: string; error_summary?: string }>; ad_review_feedback?: Record<string, unknown> }>(
    objectId, { fields: "effective_status,issues_info" });
}
export async function adStatus(adId: string) {
  return graph<{ effective_status?: string; issues_info?: Array<{ error_message?: string; error_summary?: string }>; ad_review_feedback?: { global?: Record<string, string> } }>(
    adId, { fields: "effective_status,issues_info,ad_review_feedback" });
}

export async function campaignInsights(campaignId: string) {
  const r = await graph<{ data: Array<{ spend?: string; impressions?: string; reach?: string; clicks?: string; actions?: Array<{ action_type: string; value: string }> }> }>(
    `${campaignId}/insights`, { fields: "spend,impressions,reach,clicks,actions", date_preset: "maximum" });
  const d = r.data[0];
  if (!d) return null;
  const pick = (t: string[]) => (d.actions || []).filter((a) => t.includes(a.action_type)).reduce((s, a) => s + Number(a.value || 0), 0);
  const results = pick(["onsite_conversion.messaging_conversation_started_7d"]) || pick(["link_click"]) || pick(["click_to_call_call_confirm"]);
  const spend = Number(d.spend || 0);
  return { spend, impressions: Number(d.impressions || 0), reach: Number(d.reach || 0), clicks: Number(d.clicks || 0), results, cpr: results ? spend / results : null, at: Date.now() };
}
