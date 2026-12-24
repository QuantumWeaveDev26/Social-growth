/**
 * Fixed rules that read an ad's hook and offer and score it. No AI: the same ad always gets the same answer.
 * Scores are estimates from public signals (the ad libraries don't show results for ordinary ads in India).
 */
export const HOOK_TYPES = {
  offer: "Price or offer",
  urgency: "Hurry, limited time",
  before_after: "Before and after",
  proof: "Proof and reviews",
  question: "Question",
  problem: "Problem or worry",
  how_to: "Tips and how-to",
  new: "New or launch",
  local: "Near you",
  occasion: "Occasion or festival",
  audience: "Says who it is for",
  range: "Product or collection",
  other: "Other",
} as const;
export type HookType = keyof typeof HOOK_TYPES;

const DAY = 86400e3;
export const PRICE = /(?:₹|\brs\.?|\binr)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakhs?|crores?|cr)\b)?/i;
export const DISCOUNT = /\b(?:flat|up ?to|upto|get|save)?\s*\d{1,2}\s?(?:%|percent)\s*(?:off|discount|cashback)|\bsave\s+(?:₹|rs\.?|inr)\s?\d[\d,]*/i;
export const FREE = /\b(?:buy \d+,? get \d+(?: free)?|bogo|free (?:consultation|trial|demo|class|delivery|shipping|home delivery|visit|quote|estimate|check-?up|gift|sample|site visit|session|assessment|installation)s?|no[- ]cost emi|zero[- ]cost emi|first (?:visit|session|class|order) free)\b/i;

/** The opening line people see first: the first line or sentence of the text (or the title when there is no text). */
export function hookLine(body?: string | null, title?: string | null) {
  // catalogue ads carry template fields such as {{product.name}} instead of words
  const clean = (s?: string | null) => (s || "").replace(/\{\{[^}]*\}\}/g, " ").trim();
  const text = clean(body) || clean(title);
  const line = text.split(/\n+/).map((l) => l.trim()).find((l) => /[\p{L}\p{N}]/u.test(l)) || "";
  // stop at the first sentence end, but not inside "Rs. 499" or "4.8"
  const end = /(?<!\b(?:rs|dr|mr|mrs|no|st))[.!?।]+(?=\s|$)/iu.exec(line);
  const first = end && end.index >= 12 ? line.slice(0, end.index + end[0].length) : line;
  return first.length > 160 ? `${first.slice(0, 157).trimEnd()}…` : first;
}

/** The offer written in the ad, in its own words, or "" when none is written. */
export function offerIn(body?: string | null, title?: string | null) {
  const parts = `${title || ""}\n${body || ""}`.split(/\n+|(?<=[!?।])\s+|(?<=[a-z)]\.)\s+/i).map((s) => s.trim()).filter(Boolean);
  for (const re of [DISCOUNT, FREE, PRICE]) {
    const hit = parts.find((p) => re.test(p));
    if (!hit) continue;
    if (hit.length <= 120) return hit;
    const m = re.exec(hit)!;
    const from = Math.max(0, m.index - 40);
    return `${from ? "…" : ""}${hit.slice(from, m.index + m[0].length + 50).trim()}…`;
  }
  return "";
}

export function hookType(hook: string): HookType {
  const h = hook.toLowerCase();
  if (/\bbefore\b.{0,20}\bafter\b|\btransformation/.test(h)) return "before_after";
  if (DISCOUNT.test(h) || FREE.test(h) || PRICE.test(h) || /\b(offer|discount|sale|cashback|giveaway|win)\b/.test(h)) return "offer";
  if (/\b(hurry|last (?:day|chance|few)|limited (?:time|period|offer|stock|seats?|slots?|edition)|only \d+ (?:seats?|slots?|left|days?)|ends? (?:today|tonight|soon|sunday)|don'?t miss|closing soon)\b/.test(h)) return "urgency";
  if (/\b(trusted by|rated|reviews?|testimonials?|\d[\d,]*\+?\s?(?:k\+?\s)?(?:happy|clients|customers|patients|students|families|members)|years of (?:experience|trust)|award|no\.? ?1|#1)\b|★|⭐/.test(h)) return "proof";
  if (/\b(tired of|struggling|suffering|worried|fed up|stop|mistakes?|problems?|pain|avoid|never again)\b/.test(h)) return "problem";
  if (/^(how to|here'?s how|\d+ (?:ways|tips|signs|reasons|things|steps))\b|\bhow to\b/.test(h)) return "how_to";
  // a question mark inside quoted words is someone else's question, unless the whole line is the quote
  const own = h.replace(/[“"][^”"]*[”"]/g, " ");
  if (/[?？]/.test(/\p{L}/u.test(own) ? own : h)) return "question";
  if (/\b(new|launch(?:ing|ed)?|introducing|now open|opening|just arrived|new arrivals?)\b/.test(h)) return "new";
  if (/\b(near you|near me|in your (?:area|city|locality)|in (?:bengaluru|bangalore|hyderabad|mumbai|delhi|chennai|pune|kolkata|ahmedabad|gurgaon|noida|kochi|jaipur))\b/.test(h)) return "local";
  if (/\b(weddings?|bridal|brides?|muhurt?h?am|engagement|festivals?|festive|celebrat\w*|occasions?|diwali|deepavali|christmas|new year|pongal|sankranti|ugadi|onam|eid|navratri|dussehra|rakhi|holi|valentine'?s?|mother'?s day)\b/.test(h)) return "occasion";
  if (/\b(?:for|to) (?:your |our |all |every )?(?:teams?|business(?:es)?|brands?|companies|company|staff|employees|offices?|events?|schools?|colleges?|restaurants?|startups|kids|children|women|men|mothers|parents|students|professionals|beginners|families|homes?)\b|\byour (?:team|business|brand|staff|company|office|workforce|employees)\b/.test(h)) return "audience";
  if (/\b(discover|explore|shop|collections?|range|styles?|designs?)\b/.test(h)) return "range";
  return "other";
}

export type ScoreInput = { startedAt: Date | null; endedAt: Date | null; active: boolean; versions: number };

/** Whole days an ad has run, or null when the library gives no start date. */
export function daysRun(a: Pick<ScoreInput, "startedAt" | "endedAt" | "active">, now = new Date()) {
  if (!a.startedAt) return null;
  const end = a.active ? now : a.endedAt || now;
  return Math.max(0, Math.floor((end.getTime() - a.startedAt.getTime()) / DAY));
}

/**
 * 0-100: time running 40 (full at 60 days), versions 25 (full at 5), share of competitors using the same hook
 * type 25 (full at half; "Other" isn't a shared type, so it gets none), still running 10. null = too new (under 7 days) or no start date.
 * Meta's "most seen" order isn't used: only keyword searches give it and it can't be checked for India.
 */
export function hookScore(a: ScoreInput, share: number, now = new Date()): number | null {
  const days = daysRun(a, now);
  if (days === null || days < 7) return null;
  const run = 40 * Math.min(1, days / 60);
  const versions = 25 * Math.min(1, Math.max(1, a.versions) / 5);
  const shared = 25 * Math.min(1, share / 0.5);
  return Math.round(run + versions + shared + (a.active ? 10 : 0));
}
