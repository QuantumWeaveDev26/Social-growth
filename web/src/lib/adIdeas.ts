/**
 * What an ad draft takes from Market research: ways of opening an ad that similar businesses use, never their words.
 * Also the check that keeps competitors' lines and offers the client never gave us out of a draft. Fixed rules, no AI.
 */
import { DISCOUNT, FREE, PRICE, type HookType } from "./adHooks";
import { avoidsPrice, currentDetails } from "./adFacts";
import { OPENING } from "./researchPlain";
import type { ResearchReport } from "./research";

type Opening = Exclude<HookType, "other">;
export type AdIdea = { id: Opening; tip: string; why: string };
type Details = Record<string, unknown>;

const said = (d: Details, keys: string[]) => keys.map((k) => (typeof d[k] === "string" ? d[k] : "")).filter(Boolean).join("\n");
/** What the client told us they sell and offer. Leaves out an offer whose festival is over, and "never say" and past change requests, which name things NOT to claim. */
export const clientClaims = (d: Details, note = "") =>
  [said(currentDetails(d), ["industry", "category", "city", "offer", "products", "audience", "different", "offers_now", "whatsapp", "phone", "address", "hours", "order_link"]), note].filter(Boolean).join("\n");

/** Openings that need a fact from the client. Without it the AI would have to invent one. */
const NEEDS: Partial<Record<Opening, (d: Details, note: string) => boolean>> = {
  offer: (d, note) => { const t = `${said(d, ["offer", "products", "offers_now"])}\n${note}`; return (PRICE.test(t) && !avoidsPrice(d)) || DISCOUNT.test(t) || FREE.test(t); },
  urgency: (d, note) => /\b(till|until|ends?|last date|valid|before)\b/i.test(`${said(d, ["offers_now"])}\n${note}`),
  proof: (d, note) => /\d[\d,]*\s?\+?\s?(?:k\b|years?|clients?|customers?|orders?|reviews?|stars?|teams?|companies|brands)/i.test(`${said(d, ["different"])}\n${note}`),
  before_after: (d, note) => /before\b.{0,20}\bafter/i.test(`${said(d, ["different", "offer"])}\n${note}`),
  new: (d, note) => /\b(new|launch\w*|opening|introduc\w*)\b/i.test(`${said(d, ["offers_now"])}\n${note}`),
  local: (d) => !!said(d, ["city"]),
  occasion: (d, note) => !!note || /\b(festiv\w*|wedding|diwali|christmas|new year|pongal|sankranti|ugadi|onam|eid)\b/i.test(said(d, ["offers_now", "offer", "products"])),
};

/** The best openings for this client, strongest first: used by several similar businesses, and possible with the client's own facts. */
export function adIdeas(r: ResearchReport, details: Details, note = ""): AdIdea[] {
  const d = currentDetails(details);
  const tip = (id: Opening) => (id === "offer" && avoidsPrice(d) ? "Put your offer in the first line, without a price." : OPENING[id].tip);
  const running = r.hooks.filter((h) => h.active);
  const all = new Set(running.map((h) => h.competitor)).size;
  const rows = (Object.keys(OPENING) as Opening[]).map((id) => {
    const mine = running.filter((h) => h.type === id);
    return { id, users: new Set(mine.map((h) => h.competitor)).size, strong: new Set(r.working.filter((h) => h.type === id).map((h) => h.competitor)).size, days: Math.max(0, ...mine.map((h) => h.days ?? 0)) };
  }).filter((x) => x.users >= 2 && (NEEDS[x.id]?.(d, note) ?? true)).sort((a, b) => b.strong - a.strong || b.users - a.users || b.days - a.days);
  const ideas = rows.slice(0, 4).map((x) => ({
    id: x.id, tip: tip(x.id),
    why: `${x.users} of ${all} similar businesses open an ad with ${OPENING[x.id].with}.${x.days >= 14 ? ` The longest has run for ${x.days} days, which is a good sign.` : ""}`,
  }));
  // few of them name a price: a gap this client can fill, if we know their prices
  const priced = new Set(r.offers.map((h) => h.competitor)).size;
  if (all >= 5 && priced * 3 <= all && NEEDS.offer!(d, note)) {
    const gap: AdIdea = { id: "offer", tip: tip("offer"), why: `Only ${priced} of ${all} similar businesses show a price or an offer, so yours can stand out.` };
    return [...ideas.filter((x) => x.id !== "offer").slice(0, 3), gap];
  }
  return ideas;
}

/** For ads that don't come from an idea in the research. */
export const OWN_FACTS = "Based on your own business details, not on competitors’ ads.";

// ---------------------------------------------------------------- the check

// "T-shirt" and "tshirt" are one word, so a product name doesn't fill half a run
const words = (s: string) => s.toLowerCase().normalize("NFKC").replace(/\bt[\s-]shirt/g, "tshirt").split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
const runs = (list: string[], n: number) => list.slice(0, Math.max(0, list.length - n + 1)).map((_, i) => list.slice(i, i + n).join(" "));
const digits = (s: string) => new Set((s.normalize("NFKC").match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => n.replace(/,/g, "").replace(/\.0+$/, "")));
const COPIED = 6; // words in a row

/** Promises that must be in the client's own details before an ad may make them. Each needs its own word there. */
const PROMISES: Array<[RegExp, string]> = [
  [/\bfree\b|\bmuft\b|मुफ़्त|फ्री|ఉచిత|இலவச|ಉಚಿತ/iu, "something free"],
  [/\b(?:discount|sale|cashback|bogo)\b|% ?off|\boff on\b/i, "a discount"],
  [/\b(?:guarantee[ds]?|warranty|money[- ]back|risk[- ]free)\b/i, "a guarantee"],
  [/\b(?:limited (?:time|period|offer|stock|seats?|slots?)|hurry|today only|last (?:chance|day|few)|offer ends|ends (?:today|tonight|soon))\b/i, "a deadline"],
  [/\b(?:no\.? ?1|number one|#1|cheapest|lowest price|best price|award[- ]winning|certified)\b/i, "being the best or cheapest"],
  [/\b(?:same|next)[- ]day\b|\b(?:express|instant) delivery\b/i, "fast delivery"],
  [/\bno minimum\b|\bno moq\b|\bemi\b|\bcash on delivery\b|\bcod\b/i, "order or payment terms"],
];

/** A "free" in the ad with none of the words that stand next to "free" in the client's own facts: a free mockup is not free delivery. */
function strayFree(text: string, claims: string) {
  const near = (s: string) => { const w = words(s); return w.flatMap((x, i) => (x === "free" ? [w.slice(Math.max(0, i - 4), i + 5).filter((y) => y.length > 3 && y !== "free")] : [])); };
  const ours = new Set(near(claims).flat());
  if (!ours.size) return null; // no "free" in the facts: the promise check above covers it
  const bad = near(text).find((n) => n.length && !n.some((y) => ours.has(y)));
  return bad ? `free ${bad.slice(0, 3).join(" ")}` : null;
}

/** Every run of words found in the competitors' ads, to look an ad's lines up in. */
export function competitorLines(texts: string[]) {
  return new Set(texts.flatMap((t) => runs(words(t), COPIED)));
}

/**
 * Why an ad may not be used, in plain words, or [] when it is fine. `claims` is what the client told us, `known` may add
 * their brand profile (numbers from their website count there), `reason` is the line of theirs this ad quotes, and
 * `theirs` comes from competitorLines.
 */
export function adProblems(text: string, o: { claims: string; known?: string; reason?: string; noPrice?: boolean; theirs: Set<string>; rivals?: string[] }) {
  const out: string[] = [];
  const have = digits(`${o.claims}\n${o.known || ""}`);
  const odd = [...digits(text)].filter((n) => !have.has(n));
  if (odd.length) out.push(`uses a number the client didn't give (${odd.join(", ")})`);
  if (o.noPrice && PRICE.test(text)) out.push("shows a price, which the client asked us never to do");
  const claims = `${o.claims}\n${o.reason || ""}`;
  for (const [re, what] of PROMISES) {
    const hit = re.exec(text);
    if (hit && !re.test(claims)) out.push(`promises ${what} the client didn't mention ("${hit[0].trim()}")`);
  }
  const free = strayFree(text, claims);
  if (free) out.push(`says something is free that the client didn't ("${free}")`);
  const own = new Set(runs(words(claims), COPIED));
  const copied = runs(words(text), COPIED).find((x) => o.theirs.has(x) && !own.has(x));
  if (copied) out.push(`repeats a competitor's words ("${copied}")`);
  const flat = ` ${words(text).join(" ")} `, mine = ` ${words(o.claims).join(" ")} `;
  const named = (o.rivals || []).map((n) => words(n).join(" ")).find((n) => n.length >= 5 && flat.includes(` ${n} `) && !mine.includes(` ${n} `));
  if (named) out.push(`names a competitor ("${named}")`);
  return out;
}
