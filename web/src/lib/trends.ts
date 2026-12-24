/**
 * Weekly trend notes for the planner. The n8n "Weekly trend scan" workflow reads
 * GET /api/trends (which week, which industries), researches them, and POSTs the notes back.
 * Stored in kv: trends:<period>, trends:<period>:<industry>, plus trends:latest[:<industry>] as fallback.
 */
import { eq, ne } from "drizzle-orm";
import { timingSafeEqual } from "node:crypto";
import { db, schema } from "@/db";
import { currentWeek, isWeek, nextWeek } from "./format";

const MAX = 4000;
const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function kvGet(key: string) {
  return db.select().from(schema.kv).where(eq(schema.kv.key, key)).get()?.value || "";
}
function kvSet(key: string, value: string) {
  db.insert(schema.kv).values({ key, value }).onConflictDoUpdate({ target: schema.kv.key, set: { value } }).run();
}

/** True when the request carries the shared gateway key (same key the app sends to n8n). */
export function gatewayKeyOk(header: string | null) {
  const want = process.env.AI_GATEWAY_KEY || "";
  if (!want || !header) return false;
  const a = Buffer.from(header), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The week the scan should research: the week Thursday's planning run will plan. */
export function scanPeriod() {
  return nextWeek(currentWeek());
}

/** Industries (and areas) of businesses that are onboarded or active, for the scan to research. */
export function scanTargets() {
  const rows = db.select({ details: schema.customers.details }).from(schema.customers).where(ne(schema.customers.status, "paused")).all();
  const byIndustry = new Map<string, Set<string>>();
  for (const r of rows) {
    let d: Record<string, string> = {};
    try { d = JSON.parse(r.details || "{}"); } catch { /* skip */ }
    const ind = (d.industry || "").trim();
    if (!ind) continue;
    if (!byIndustry.has(ind)) byIndustry.set(ind, new Set());
    if (d.city?.trim()) byIndustry.get(ind)!.add(d.city.trim());
  }
  return [...byIndustry].map(([industry, cities]) => ({ industry, key: slug(industry), cities: [...cities].slice(0, 10) }));
}

/** Saves the scan's notes. `general` = what's trending on Indian social media; `industries` = notes per industry name. */
export function saveTrends(period: string, general: string, industries: Record<string, string>) {
  if (!isWeek(period) && !/^\d{4}-\d{2}$/.test(period)) throw new Error("period must be YYYY-Www or YYYY-MM");
  let saved = 0;
  const put = (suffix: string, text: string) => {
    const t = (text || "").trim().slice(0, MAX);
    if (!t) return;
    kvSet(`trends:${period}${suffix}`, t);
    kvSet(`trends:latest${suffix}`, t);
    saved++;
  };
  put("", general);
  for (const [name, text] of Object.entries(industries || {})) if (slug(name)) put(`:${slug(name)}`, text);
  kvSet("trends:updated", JSON.stringify({ period, at: new Date().toISOString(), saved }));
  return saved;
}

/** Trend notes for one client's plan: their industry's notes first, then the general ones. */
export function trendsFor(period: string, industry?: string) {
  const pick = (suffix: string) => kvGet(`trends:${period}${suffix}`) || kvGet(`trends:latest${suffix}`);
  const ind = industry && slug(industry) ? pick(`:${slug(industry)}`) : "";
  const gen = pick("");
  return [ind && `For ${industry}:\n${ind}`, gen && `General:\n${gen}`].filter(Boolean).join("\n\n").slice(0, MAX);
}
