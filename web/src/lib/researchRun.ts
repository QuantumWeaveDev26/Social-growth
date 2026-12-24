/**
 * Runs of the competitor ad collection. n8n makes the searches; this file decides which ones a run may make, so a
 * double click, a retry or the weekly run can't pay for the same search twice.
 * kv research_run:<niche> is the niche's latest run, kv research_left is what SearchApi last said is left.
 */
import { eq, gt, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentWeek, nextWeek } from "./format";
import { dueSearches, maxSearches, searchId, type Search } from "./research";

/** After this a silent run is given up. Shorter than the gap between Wednesday's two runs, so the second can retry. */
const GIVE_UP = 20 * 60_000;
type Run = { id: string; niche: string; at: number; ids: string[]; claimed?: boolean; error?: string };
type Left = { left: number; at: number };

const kvGet = <T>(key: string): T | null => {
  try { const v = db.select().from(schema.kv).where(eq(schema.kv.key, key)).get()?.value; return v ? (JSON.parse(v) as T) : null; } catch { return null; }
};
const kvSet = (key: string, v: unknown) => {
  const value = JSON.stringify(v);
  db.insert(schema.kv).values({ key, value }).onConflictDoUpdate({ target: schema.kv.key, set: { value } }).run();
};
const runKey = (niche: string) => `research_run:${niche}`;
const idOf = (s: Search) => searchId(s.week, s.niche, s.kind, s.value);

/** The niche's latest run and how far it got, read from the answers saved since it started. */
export function researchRun(niche: string) {
  const run = kvGet<Run>(runKey(niche));
  if (!run) return null;
  const rows = run.ids.length ? db.select().from(schema.researchSearches).where(inArray(schema.researchSearches.id, run.ids)).all().filter((r) => r.at.getTime() >= run.at) : [];
  const finished = rows.length >= run.ids.length;
  const status = run.error ? "failed" as const : finished ? "done" as const : Date.now() - run.at > GIVE_UP ? "stopped" as const : "running" as const;
  return {
    ...run, status, total: run.ids.length, saved: rows.length, failed: rows.filter((r) => r.error).length, ads: rows.reduce((n, r) => n + r.ads, 0),
    pending: status === "running" ? run.ids.filter((id) => !rows.some((r) => r.id === id)) : [],
    endedAt: rows.length ? new Date(Math.max(...rows.map((r) => r.at.getTime()))) : new Date(run.at),
  };
}

const pendingIds = (exceptNiche?: string) =>
  db.select({ id: schema.researchNiches.id }).from(schema.researchNiches).all().filter((n) => n.id !== exceptNiche).flatMap((n) => researchRun(n.id)?.pending || []);

/** Searches left on the SearchApi account, less those made or promised since it last told us. null until the first run. */
export function searchesLeft(exceptNiche?: string) {
  const l = kvGet<Left>("research_left");
  if (!l) return null;
  const since = db.select({ id: schema.researchSearches.id }).from(schema.researchSearches).where(gt(schema.researchSearches.at, new Date(l.at))).all().length;
  return Math.max(0, l.left - since - pendingIds(exceptNiche).length);
}

/** Keeps SearchApi's own count (its account answer, sent on by n8n at the start of a run). */
export function saveSearchesLeft(account: unknown) {
  const left = Number((account as { account?: { remaining_searches?: unknown } } | null)?.account?.remaining_searches ?? NaN);
  if (!Number.isFinite(left) || left < 0) return false;
  kvSet("research_left", { left: Math.floor(left), at: Date.now() } satisfies Left);
  return true;
}

/** What "Collect now" would search for this niche. */
export function nextCollection(niche: string) {
  const due = dueSearches(niche);
  return due.slice(0, Math.min(maxSearches(), searchesLeft() ?? Infinity));
}

/** Searches one week of this niche takes with today's competitors. */
export const weeklySearches = (niche: string) => Math.min(maxSearches(), dueSearches(niche, nextWeek(currentWeek())).length);

/** The searches n8n may make: those of one started run, or everything due for the weekly run. */
export function claimSearches(runId?: string | null): { week: string; searches: Search[] } {
  const week = currentWeek();
  if (runId) {
    const niche = db.select({ id: schema.researchNiches.id }).from(schema.researchNiches).all().find((n) => kvGet<Run>(runKey(n.id))?.id === runId)?.id;
    const run = niche && researchRun(niche);
    if (!run || run.status !== "running") return { week, searches: [] };
    const searches = dueSearches(run.niche).filter((s) => run.pending.includes(idOf(s))).slice(0, searchesLeft(run.niche) ?? undefined);
    const { id, at } = run;
    kvSet(runKey(run.niche), { id, niche: run.niche, at, ids: searches.map(idOf), claimed: true, ...(searches.length ? {} : { error: "No searches are left on the SearchApi account" }) } satisfies Run);
    return { week, searches };
  }
  const busy = new Set(pendingIds());
  const searches = dueSearches().filter((s) => !busy.has(idOf(s))).slice(0, Math.min(maxSearches(), searchesLeft() ?? Infinity));
  for (const niche of new Set(searches.map((s) => s.niche))) {
    // a niche with a run still going keeps it; the weekly run only adds to it
    const now = researchRun(niche);
    const mine = searches.filter((s) => s.niche === niche).map(idOf);
    kvSet(runKey(niche), (now?.status === "running" ? { id: now.id, niche, at: now.at, ids: [...now.ids, ...mine] } : { id: crypto.randomUUID(), niche, at: Date.now(), ids: mine }) satisfies Run);
  }
  return { week, searches };
}

/** Starts a collection for one niche through n8n. Does nothing while one is running or when nothing is due. */
export async function startCollection(niche: string) {
  // no await before the run is stored, so two clicks can't both get past this check
  if (researchRun(niche)?.status === "running") return;
  const searches = nextCollection(niche);
  if (!searches.length) return;
  const run: Run = { id: crypto.randomUUID(), niche, at: Date.now(), ids: searches.map(idOf) };
  kvSet(runKey(niche), run);
  // a failed run gives n8n no searches; one n8n has already picked up is under way, whatever its answer to us was
  const fail = (error: string) => { const now = kvGet<Run>(runKey(niche)); if (now?.id === run.id && !now.claimed) kvSet(runKey(niche), { ...run, error }); };
  const gateway = process.env.AI_GATEWAY_URL;
  if (!gateway) return fail("The n8n address isn’t set on the server");
  try {
    const res = await fetch(new URL("brandmint-competitor-ads", gateway), {
      method: "POST", headers: { "Content-Type": "application/json", "x-qw-key": process.env.AI_GATEWAY_KEY || "" },
      body: JSON.stringify({ run: run.id }), signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 404) fail("The competitor ads workflow in n8n is switched off");
    else if (res.status === 401 || res.status === 403) fail("n8n refused the key. Check the “BrandMint gateway” credential");
    else if (!res.ok) fail(`n8n answered with error ${res.status}`);
  } catch {
    fail("n8n didn’t answer. Try again in a minute");
  }
}
