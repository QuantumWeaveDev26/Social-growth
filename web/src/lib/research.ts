/**
 * Weekly competitor ad research. The n8n workflow reads GET /api/research (which searches to make), runs them on
 * SearchApi and posts each raw answer back; this file stores the ads and builds the Market research page from them.
 * Collection never uses our server, Meta app, tokens or a client's account.
 */
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentWeek, isWeek, weekIndex } from "./format";
import { looksLikeRival, mentions, searchTerms } from "./rivals";
import { daysRun, HOOK_TYPES, hookLine, hookScore, hookType, offerIn, type HookType } from "./adHooks";

type Json = Record<string, unknown>;
export type SearchKind = "find" | "keyword" | "page" | "google";
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown, max = 2000) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) : "");
const date = (v: unknown) => { const d = new Date(typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : str(v)); return v && !isNaN(d.getTime()) ? d : null; };
const cap = (name: string, fallback: number) => { const n = Number(process.env[name]); return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback; };

export function parseKeywords(raw: string): string[] {
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v.filter((k) => typeof k === "string" && k.trim()) : []; } catch { return []; }
}

/** Host of a business website, or "" for social, chat, shop and form links that don't belong to one business. */
export function siteHost(url?: string | null) {
  if (!url) return "";
  let host = "";
  try { host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) return "";
  const shared = /(^|\.)(facebook\.com|fb\.com|fb\.me|fb\.watch|instagram\.com|whatsapp\.com|wa\.me|m\.me|messenger\.com|google\.com|goo\.gl|forms\.gle|youtube\.com|youtu\.be|linktr\.ee|bit\.ly|tinyurl\.com|amazon\.[a-z.]+|flipkart\.com|practo\.com|play\.google\.com|apps\.apple\.com)$/;
  return shared.test(host) ? "" : host;
}

// ---------------------------------------------------------------- what to search

export const searchId = (week: string, nicheId: string, kind: SearchKind, value: string) => `${week}:${nicheId}:${kind}:${value.toLowerCase()}`;

export type Search = { niche: string; week: string; kind: SearchKind; value: string; params: Record<string, string> };
/** Most searches one run may make, so it can't eat the search allowance. */
export const maxSearches = () => cap("RESEARCH_MAX_SEARCHES", 25);

/** This week's searches still to make, as ready SearchApi parameters: for one niche, or all that are collected weekly. */
export function dueSearches(nicheId?: string, week = currentWeek()): Search[] {
  const pagesPer = cap("RESEARCH_COMPETITORS_PER_NICHE", 8);
  const done = new Set(db.select({ id: schema.researchSearches.id }).from(schema.researchSearches)
    .where(and(eq(schema.researchSearches.week, week), isNull(schema.researchSearches.error))).all().map((r) => r.id));
  const niches = db.select().from(schema.researchNiches).where(nicheId ? eq(schema.researchNiches.id, nicheId) : eq(schema.researchNiches.collect, true)).all();
  const perNiche = niches.map((n) => {
    const add = (kind: SearchKind, value: string, params: Record<string, string>): Search => ({ niche: n.id, week, kind, value, params });
    const country = n.country || "IN";
    const comps = db.select().from(schema.competitors).where(and(eq(schema.competitors.nicheId, n.id), eq(schema.competitors.status, "on"))).all();
    const adCount = new Map<string, number>();
    for (const a of db.select({ c: schema.competitorAds.competitorId }).from(schema.competitorAds).where(eq(schema.competitorAds.nicheId, n.id)).all()) adCount.set(a.c, (adCount.get(a.c) || 0) + 1);
    // competitors the team named first, then likely rivals, then the ones with most ads
    const doubt = new Set(doubtful(n, comps).map((c) => c.id));
    comps.sort((a, b) => Number(b.source === "manual") - Number(a.source === "manual") || Number(doubt.has(a.id)) - Number(doubt.has(b.id)) || (adCount.get(b.id) || 0) - (adCount.get(a.id) || 0));
    const top = comps.slice(0, pagesPer);
    return [
      ...top.filter((c) => !c.metaPageId).map((c) => add("find", c.name, { engine: "meta_ad_library_page_search", q: c.name, country })),
      ...parseKeywords(n.keywords).slice(0, 5).map((q) => add("keyword", q, { engine: "meta_ad_library", q, country, active_status: "active", sort_by: "impressions_high_to_low" })),
      ...top.filter((c) => c.metaPageId).map((c) => add("page", c.metaPageId!, { engine: "meta_ad_library", page_id: c.metaPageId!, country, active_status: "active" })),
      ...top.filter((c) => c.website).map((c) => add("google", c.website!, { engine: "google_ads_transparency_center", domain: c.website!, region: country })),
    ].filter((s) => !done.has(searchId(week, n.id, s.kind, s.value)));
  });
  // take turns between niches so a cap never starves the last one
  const searches: Search[] = [];
  for (let i = 0; perNiche.some((l) => i < l.length); i++) for (const l of perNiche) if (l[i]) searches.push(l[i]);
  return searches;
}

// ---------------------------------------------------------------- storing what came back

type FoundAd = {
  extId: string; pageId: string; pageName: string; category: string; body: string; title: string; cta: string; linkUrl: string; format: string;
  platforms: string[]; startedAt: Date | null; endedAt: Date | null; active: boolean; versions: number;
};

function readMetaAd(a: Json): FoundAd | null {
  const s = obj(a.snapshot);
  const extId = str(a.ad_archive_id, 60);
  const pageId = str(a.page_id, 60) || str(s.page_id, 60);
  if (!extId || !pageId) return null;
  const card = list(s.cards)[0] || {};
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : str(obj(v).text, 4000)).slice(0, 4000);
  const words = (v: string) => (/^\s*(\{\{[^}]*\}\}\s*)+$/.test(v) ? "" : v); // catalogue template only
  const display = str(s.display_format, 30).toLowerCase();
  const active = a.is_active !== false;
  return {
    extId, pageId, pageName: str(a.page_name, 200) || str(s.page_name, 200) || "Unnamed page",
    category: (Array.isArray(s.page_categories) ? s.page_categories : []).map((x) => str(x, 80)).find((x) => x && x !== "Profile") || "",
    body: words(text(s.body)) || text(card.body), title: words(str(s.title, 300)) || str(card.title, 300),
    cta: str(s.cta_text, 60) || str(card.cta_text, 60), linkUrl: str(s.link_url, 1000) || str(card.link_url, 1000),
    format: list(s.videos).length || display === "video" ? "video" : /carousel|dco|dpa/.test(display) || list(s.cards).length > 1 ? "carousel" : "image",
    platforms: Array.isArray(a.publisher_platform) ? a.publisher_platform.map((p) => str(p, 30).toLowerCase()).filter(Boolean) : [],
    startedAt: date(a.start_date), endedAt: active ? null : date(a.end_date), active,
    versions: Math.max(1, Math.floor(Number(a.collation_count) || 1)),
  };
}

function readGoogleAd(a: Json): FoundAd | null {
  const extId = str(a.id, 80);
  if (!extId) return null;
  const last = date(a.last_shown_datetime);
  const active = !last || Date.now() - last.getTime() < 8 * 86400e3;
  return {
    extId, pageId: "", pageName: str(obj(a.advertiser).name, 200), category: "", body: "", title: "", cta: "", linkUrl: str(a.details_link, 1000),
    format: str(a.format, 20).toLowerCase() || "text", platforms: ["google"], startedAt: date(a.first_shown_datetime),
    endedAt: active ? null : last, active, versions: 1,
  };
}

/** The Page a business name most likely means: same name, then verified, then most liked. */
function bestPage(pages: Json[], name: string) {
  const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return pages.filter((p) => p.page_is_deleted !== true && p.entity_type !== "IG_ADS_IDENTITY" && str(p.page_id) && plain(str(p.name)) === plain(name))
    .sort((a, b) => Number(b.verification === "BLUE_VERIFIED") - Number(a.verification === "BLUE_VERIFIED") || (Number(b.likes) || 0) - (Number(a.likes) || 0))[0];
}

/** Stores one SearchApi answer. Safe to send twice. Returns how many ads it held. */
export function saveSearch(input: { niche: string; week: string; kind: string; value: string; response: unknown; error?: string }) {
  const { week, value } = input;
  const kind = input.kind as SearchKind;
  if (!isWeek(week)) throw new Error("week must be YYYY-Www");
  if (!["find", "keyword", "page", "google"].includes(kind) || !value) throw new Error("kind must be find, keyword, page or google, with a value");
  const niche = db.select().from(schema.researchNiches).where(eq(schema.researchNiches.id, input.niche)).get();
  if (!niche) throw new Error("unknown niche");
  const r = obj(input.response);
  const raw = kind === "google" ? r.ad_creatives : kind === "find" ? r.page_results : r.ads;
  // SearchApi reports "no results" as an error text; that is a finished search with 0 ads
  const said = input.error || str(obj(r.error).message, 300) || str(r.error, 300);
  const empty = /no results|didn'?t return any results|not found any/i.test(said);
  const error = said && !empty ? said.slice(0, 300) : !said && !Array.isArray(raw) && !r.search_information ? "The answer had no ad list" : null;
  const ads = error || kind === "find" ? [] : list(raw).map(kind === "google" ? readGoogleAd : readMetaAd).filter((a): a is FoundAd => !!a);

  db.transaction((tx) => {
    const comps = tx.select().from(schema.competitors).where(eq(schema.competitors.nicheId, niche.id)).all();
    const accepted = new Set(parseKeywords(niche.pageTypes).map((t) => t.toLowerCase()));
    const terms = searchTerms(parseKeywords(niche.keywords), niche.name);
    const seen = new Set<string>();
    if (kind === "find" && !error) {
      const page = bestPage(list(raw), value);
      const comp = comps.find((c) => !c.metaPageId && c.name.toLowerCase() === value.toLowerCase());
      const twin = page && comps.find((c) => c.metaPageId === str(page.page_id));
      if (page && comp && !twin) tx.update(schema.competitors).set({ metaPageId: str(page.page_id, 60), category: str(page.category, 80) || null }).where(eq(schema.competitors.id, comp.id)).run();
      else if (twin && comp) {
        // the same business was already found through its ads: keep that one, under the team's choice
        tx.update(schema.competitors).set({ status: "on", source: "manual", website: twin.website || comp.website }).where(eq(schema.competitors.id, twin.id)).run();
        tx.update(schema.competitorAds).set({ competitorId: twin.id }).where(eq(schema.competitorAds.competitorId, comp.id)).run();
        tx.delete(schema.competitors).where(eq(schema.competitors.id, comp.id)).run();
      }
    }
    ads.forEach((a, i) => {
      let comp = kind === "google" ? comps.find((c) => c.website === value) : comps.find((c) => c.metaPageId === a.pageId);
      const host = kind === "google" ? "" : siteHost(a.linkUrl);
      if (!comp && kind !== "google") {
        // a competitor the team typed in by name gets its page id from the first matching ad
        comp = comps.find((c) => !c.metaPageId && c.name.toLowerCase() === a.pageName.toLowerCase());
        if (comp) {
          tx.update(schema.competitors).set({ metaPageId: a.pageId }).where(eq(schema.competitors.id, comp.id)).run();
          comp.metaPageId = a.pageId;
        } else {
          comp = tx.insert(schema.competitors).values({ nicheId: niche.id, name: a.pageName, metaPageId: a.pageId, website: host || null, category: a.category || null, status: accepted.has(a.category.toLowerCase()) && looksLikeRival(terms, a.pageName, [`${a.title}\n${a.body}`]) ? "on" : "review" }).returning().get();
          comps.push(comp);
        }
      }
      if (!comp) return;
      if (host && !comp.website) {
        tx.update(schema.competitors).set({ website: host }).where(eq(schema.competitors.id, comp.id)).run();
        comp.website = host;
      }
      if (a.category && !comp.category) {
        tx.update(schema.competitors).set({ category: a.category }).where(eq(schema.competitors.id, comp.id)).run();
        comp.category = a.category;
      }
      const source = kind === "google" ? "google" : "meta";
      const old = tx.select().from(schema.competitorAds)
        .where(and(eq(schema.competitorAds.nicheId, niche.id), eq(schema.competitorAds.source, source), eq(schema.competitorAds.extId, a.extId))).get();
      const place = kind === "keyword" ? i + 1 : null;
      const before = old?.lastWeek === week ? old.rank : null;
      const rank = place === null ? before : before === null ? place : Math.min(before, place);
      const facts = {
        // a search can return less than an earlier one did (sign-in-only ads have just the text), so keep what we have
        body: a.body || old?.body || null, title: a.title || old?.title || null, cta: a.cta || old?.cta || null, linkUrl: a.linkUrl || old?.linkUrl || null,
        format: a.format, platforms: a.platforms.length ? JSON.stringify(a.platforms) : old?.platforms || "[]", startedAt: a.startedAt || old?.startedAt || null,
      };
      // an older week sent again late must not undo newer facts
      const stale = !!old && old.lastWeek > week;
      const row = old
        ? (stale ? old : tx.update(schema.competitorAds).set({ ...facts, endedAt: a.endedAt, active: a.active, versions: a.versions, rank, lastWeek: week }).where(eq(schema.competitorAds.id, old.id)).returning().get())
        : tx.insert(schema.competitorAds).values({ ...facts, nicheId: niche.id, competitorId: comp.id, source, extId: a.extId, endedAt: a.endedAt, active: a.active, versions: a.versions, rank, firstWeek: week, lastWeek: week }).returning().get();
      seen.add(row.id);
      tx.insert(schema.adSightings).values({ adId: row.id, week, rank, versions: a.versions })
        .onConflictDoUpdate({ target: [schema.adSightings.adId, schema.adSightings.week], set: { rank, versions: a.versions } }).run();
    });

    // The library lists only running ads, so an ad missing from a competitor's full list has stopped.
    // With more pages to read we can't tell, so nothing is marked.
    const complete = !error && !str(obj(r.pagination).next_page_token, 10);
    if (kind === "page" && complete) {
      const comp = comps.find((c) => c.metaPageId === value);
      const running = comp ? tx.select().from(schema.competitorAds)
        .where(and(eq(schema.competitorAds.competitorId, comp.id), eq(schema.competitorAds.source, "meta"), eq(schema.competitorAds.active, true))).all() : [];
      for (const a of running) if (!seen.has(a.id) && a.lastWeek < week) tx.update(schema.competitorAds).set({ active: false, endedAt: new Date() }).where(eq(schema.competitorAds.id, a.id)).run();
    }
    const log = { ads: ads.length, total: error ? 0 : Math.max(ads.length, Math.floor(Number(obj(r.search_information).total_results) || 0)), error, at: new Date() };
    tx.insert(schema.researchSearches).values({ id: searchId(week, niche.id, kind, value), nicheId: niche.id, week, kind, value, ...log })
      .onConflictDoUpdate({ target: schema.researchSearches.id, set: log }).run();
  });
  return { ads: ads.length, error };
}

// ---------------------------------------------------------------- the Market research page

export type HookCard = {
  hook: string; type: HookType; score: number | null; days: number | null; ads: number; versions: number; active: boolean;
  competitor: string; format: string; offer: string; link: string | null;
};

const adLink = (a: typeof schema.competitorAds.$inferSelect) =>
  a.source === "meta" ? `https://www.facebook.com/ads/library/?id=${encodeURIComponent(a.extId)}` : /^https:\/\/adstransparency\.google\.com\//.test(a.linkUrl || "") ? a.linkUrl : null;

type Niche = typeof schema.researchNiches.$inferSelect;
type Competitor = typeof schema.competitors.$inferSelect;
type Own = { pageId?: string | null; name?: string; site?: string | null };

/** Leaves the client's own Page out of their competitors. */
function notOwn(own: Own) {
  const name = (own.name || "").trim().toLowerCase(), site = siteHost(own.site);
  return (c: Competitor) => !(own.pageId && c.metaPageId === own.pageId) && c.name.trim().toLowerCase() !== name && !(site && c.website === site);
}
function ownOf(c: typeof schema.customers.$inferSelect): Own {
  const conn = db.select({ pageId: schema.metaConnections.pageId }).from(schema.metaConnections).where(eq(schema.metaConnections.customerId, c.id)).get();
  return { pageId: conn?.pageId, name: c.businessName, site: c.websiteUrl };
}

/** Counted businesses that don't look like rivals and that nobody has confirmed. */
function doubtful(niche: Niche, comps: Competitor[]) {
  const terms = searchTerms(parseKeywords(niche.keywords), niche.name);
  const ads = db.select().from(schema.competitorAds).where(eq(schema.competitorAds.nicheId, niche.id)).all();
  return comps.filter((c) => c.status === "on" && c.source === "ads" && !looksLikeRival(terms, c.name, ads.filter((a) => a.competitorId === c.id).map((a) => `${a.title || ""}\n${a.body || ""}`)));
}

/** The niche's businesses sorted for the team: likely rivals to add, doubtful ones to drop, and the rest. */
export function rivalCheck(c: typeof schema.customers.$inferSelect, niche: Niche) {
  const comps = db.select().from(schema.competitors).where(eq(schema.competitors.nicheId, niche.id)).all().filter(notOwn(ownOf(c)));
  const ads = db.select().from(schema.competitorAds).where(eq(schema.competitorAds.nicheId, niche.id)).all();
  const terms = searchTerms(parseKeywords(niche.keywords), niche.name);
  const rows = comps.map((x) => {
    const mine = ads.filter((a) => a.competitorId === x.id).sort((a, b) => (daysRun(b) ?? 0) - (daysRun(a) ?? 0));
    // the line that shows why it looks like a rival, or else the first line of its longest-running ad
    const lines = mine.flatMap((a) => `${a.body || ""}\n${a.title || ""}`.split(/\n+/)).map((l) => l.trim()).filter((l) => l && !l.includes("{{"));
    const why = terms.length ? lines.find((l) => mentions(terms, l)) : "";
    const best = mine.find((a) => hookLine(a.body, a.title));
    return { ...x, ads: mine.length, says: why ? (why.length > 140 ? `${why.slice(0, 137).trimEnd()}…` : why) : best ? hookLine(best.body, best.title) : "", link: mine[0] ? adLink(mine[0]) : null, likely: looksLikeRival(terms, x.name, mine.map((a) => `${a.title || ""}\n${a.body || ""}`)) };
  }).sort((a, b) => b.ads - a.ads || a.name.localeCompare(b.name));
  return {
    all: rows, counted: rows.filter((x) => x.status === "on"),
    suggested: rows.filter((x) => x.status === "review" && x.likely),
    doubtful: rows.filter((x) => x.status === "on" && x.source === "ads" && !x.likely),
  };
}
export type RivalRow = ReturnType<typeof rivalCheck>["all"][number];

/** Everything the research page shows for one niche. `ownPageId` / `ownName` keep the client's own ads out. */
export function researchReport(nicheId: string, own: Own = {}, now = new Date()) {
  const niche = db.select().from(schema.researchNiches).where(eq(schema.researchNiches.id, nicheId)).get();
  if (!niche) return null;
  const comps = db.select().from(schema.competitors).where(and(eq(schema.competitors.nicheId, nicheId), eq(schema.competitors.status, "on"))).all()
    .filter(notOwn(own));
  const byId = new Map(comps.map((c) => [c.id, c]));
  const ads = db.select().from(schema.competitorAds).where(eq(schema.competitorAds.nicheId, nicheId)).all().filter((a) => byId.has(a.competitorId));
  const searches = db.select().from(schema.researchSearches).where(eq(schema.researchSearches.nicheId, nicheId)).all();
  const weeks = [...new Set(searches.filter((s) => !s.error).map((s) => s.week))].sort();

  // the same opening line from one competitor is one hook, however many ads carry it
  const groups = new Map<string, { hook: string; type: HookType; ads: typeof ads }>();
  for (const a of ads) {
    const hook = a.source === "meta" ? hookLine(a.body, a.title) : "";
    if (!hook) continue;
    const key = `${a.competitorId}|${hook.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`;
    const g = groups.get(key) || { hook, type: hookType(hook), ads: [] };
    g.ads.push(a);
    groups.set(key, g);
  }
  const all = [...groups.values()];
  const users = new Map<HookType, Set<string>>();
  for (const g of all) users.set(g.type, (users.get(g.type) || new Set<string>()).add(g.ads[0].competitorId));
  const withHooks = new Set(all.map((g) => g.ads[0].competitorId)).size;

  const hooks: HookCard[] = all.map((g) => {
    const versions = Math.max(g.ads.length, ...g.ads.map((a) => a.versions));
    const share = g.type === "other" ? 0 : users.get(g.type)!.size / Math.max(1, withHooks);
    const scored = g.ads.map((a) => ({ a, score: hookScore({ ...a, versions }, share, now) })).sort((x, y) => (y.score ?? -1) - (x.score ?? -1) || (daysRun(y.a, now) ?? 0) - (daysRun(x.a, now) ?? 0));
    const { a, score } = scored[0];
    return {
      hook: g.hook, type: g.type, score, days: daysRun(a, now), ads: g.ads.length, versions, active: g.ads.some((x) => x.active),
      competitor: byId.get(a.competitorId)!.name, format: a.format || "image", offer: offerIn(a.body, a.title), link: adLink(a),
    };
  }).sort((x, y) => (y.score ?? -1) - (x.score ?? -1) || (y.days ?? 0) - (x.days ?? 0));

  const types = (Object.keys(HOOK_TYPES) as HookType[]).map((type) => {
    const mine = hooks.filter((h) => h.type === type), scored = mine.filter((h) => h.score !== null);
    return {
      type, label: HOOK_TYPES[type], hooks: mine.length, ads: mine.reduce((n, h) => n + h.ads, 0), competitors: users.get(type)?.size || 0,
      score: scored.length ? Math.round(scored.reduce((n, h) => n + h.score!, 0) / scored.length) : null,
    };
  }).filter((t) => t.hooks).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.competitors - a.competitors);

  const offers = [...new Map(hooks.filter((h) => h.offer && h.active).map((h) => [`${h.competitor}|${h.offer.toLowerCase()}`, h])).values()];
  const span = weeks.length ? weekIndex(weeks[weeks.length - 1]) - weekIndex(weeks[0]) + 1 : 0;
  return {
    niche, weeks, lastWeek: weeks[weeks.length - 1] || null, adCount: ads.length, running: ads.filter((a) => a.active).length,
    hooks, types, offers,
    // at most three per competitor, so one big advertiser doesn't fill the list
    working: hooks.filter((h) => h.active && (h.score ?? 0) >= 60).filter((h, i, l) => l.slice(0, i).filter((x) => x.competitor === h.competitor).length < 3),
    // needs three weekly scans before "it stopped" means anything
    stoppedReady: weeks.length >= 3 && span >= 3,
    stopped: hooks.filter((h) => !h.active && h.days !== null && h.days <= 14),
    competitors: comps.map((c) => {
      const mine = ads.filter((a) => a.competitorId === c.id && a.active);
      // we read the first page of a long list, so show the library's own total where there is one
      const total = (kind: SearchKind, value: string | null) => searches.filter((s) => s.kind === kind && !s.error && s.week === weeks[weeks.length - 1] && s.value === value)[0];
      const google = mine.filter((a) => a.source === "google").length;
      return { id: c.id, name: c.name, website: c.website, meta: Math.max(mine.filter((a) => a.source === "meta").length, total("page", c.metaPageId)?.total || 0), google, moreGoogle: (total("google", c.website)?.total || 0) > google, longest: Math.max(0, ...mine.map((a) => daysRun(a, now) ?? 0)) };
    }).sort((a, b) => b.meta + b.google - (a.meta + a.google)),
  };
}
export type ResearchReport = NonNullable<ReturnType<typeof researchReport>>;

/** The report for one client, without their own ads. null when they have no niche yet. */
export function clientResearch(c: typeof schema.customers.$inferSelect) {
  if (!c.nicheId) return null;
  return researchReport(c.nicheId, ownOf(c));
}

/** True once there is something to show, so the client's menu has no empty page. */
export function hasResearch(nicheId: string | null) {
  return !!nicheId && !!db.select({ id: schema.competitorAds.id }).from(schema.competitorAds)
    .innerJoin(schema.competitors, eq(schema.competitors.id, schema.competitorAds.competitorId))
    .where(and(eq(schema.competitorAds.nicheId, nicheId), eq(schema.competitors.status, "on"))).limit(1).get();
}

/** First guess at a client's niche from their onboarding answers, for the team to correct. */
export function suggestNiche(c: typeof schema.customers.$inferSelect) {
  let d: Record<string, unknown> = {};
  try { d = JSON.parse(c.details || "{}"); } catch { /* keep empty */ }
  const kind = str(d.category, 80) || str(d.industry, 80).replace(/_/g, " ");
  const city = str(d.city, 60).split(",")[0].trim();
  return { name: [kind, city].filter(Boolean).join(", "), keywords: kind ? [...new Set([[kind, city].filter(Boolean).join(" "), kind])] : [] };
}

/** Clients sharing a niche, so the team knows who an edit affects. */
export function nicheClients(nicheId: string, exceptId: string) {
  return db.select({ name: schema.customers.businessName }).from(schema.customers).where(and(eq(schema.customers.nicheId, nicheId), ne(schema.customers.id, exceptId))).all().map((r) => r.name);
}

/** Searches made in the last 30 days (all niches, or some). */
export function searchesUsed(nicheIds?: string[]) {
  const since = Date.now() - 30 * 86400e3;
  return db.select({ at: schema.researchSearches.at }).from(schema.researchSearches).where(nicheIds ? inArray(schema.researchSearches.nicheId, nicheIds) : undefined).all().filter((r) => r.at.getTime() > since).length;
}
