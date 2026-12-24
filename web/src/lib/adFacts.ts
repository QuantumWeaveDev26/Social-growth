/** Which of a client's own facts an ad may use today, and the lines from their website that give buyers a reason. Fixed rules, no AI. */
import { DISCOUNT, PRICE } from "./adHooks";

type Details = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Festivals and the months (1-12) in which an offer that names one still makes sense. */
const SEASONS: Array<[RegExp, string, number[]]> = [
  [/\b(?:diwali|deepavali)\b/i, "Diwali", [9, 10, 11]],
  [/\b(?:navratri|dussehra|dasara|durga puja)\b/i, "Navratri", [9, 10]],
  [/\b(?:christmas|xmas)\b/i, "Christmas", [11, 12]],
  [/\bnew year\b/i, "New Year", [12, 1]],
  [/\b(?:pongal|sankranti)\b/i, "Sankranti", [12, 1]],
  [/\brepublic day\b/i, "Republic Day", [1]],
  [/\bvalentine/i, "Valentine's Day", [1, 2]],
  [/\bholi\b/i, "Holi", [2, 3]],
  [/\b(?:ugadi|gudi padwa)\b/i, "Ugadi", [3, 4]],
  [/\bindependence day\b/i, "Independence Day", [7, 8]],
  [/\b(?:rakhi|raksha bandhan)\b/i, "Raksha Bandhan", [7, 8]],
  [/\bonam\b/i, "Onam", [8, 9]],
  [/\bganesh/i, "Ganesh Chaturthi", [8, 9]],
];
export const istMonth = (now = new Date()) => new Date(now.getTime() + 5.5 * 3600e3).getUTCMonth() + 1;

/** The festival a text is tied to when it is not that time of year, or null. */
export function outOfSeason(text: string, month = istMonth()) {
  const named = SEASONS.filter(([re]) => re.test(text));
  return named.length && !named.some(([, , months]) => months.includes(month)) ? named[0][1] : null;
}

/** The client asked us never to talk about price. */
export const avoidsPrice = (d: Details) => /\b(?:prices?|pricing|rates?|costs?)\b/i.test(str(d.avoid));

/** The client's details without an offer whose festival is over. */
export const currentDetails = (d: Details, month = istMonth()): Details => (outOfSeason(str(d.offers_now), month) ? { ...d, offers_now: "" } : d);

const SKIP = /guardrail|voice|tone|lexicon|visual|audience|never|avoid|don.?t/i;

/** Lines of the brand profile (written from the client's website) that an ad may use as a reason to choose them. */
export function websiteFacts(profileMd: string, d: Details, month = istMonth()) {
  const noPrice = avoidsPrice(d), oldOffer = !!outOfSeason(str(d.offers_now), month);
  const out: string[] = [];
  let skip = false;
  for (const raw of profileMd.split("\n")) {
    const line = raw.replace(/\*\*/g, "").trim();
    if (!line) continue;
    const bullet = /^[-•*]\s/.test(line);
    const heading = line.replace(/^#+\s*/, "").replace(/:$/, "");
    if (!bullet && (line.startsWith("#") || heading.split(/\s+/).length <= 5)) { skip = SKIP.test(heading); continue; }
    if (skip) continue;
    for (const part of line.replace(/^[-•*]\s*/, "").split(/;|(?<=[a-z)”"]\.)\s+/)) {
      const fact = part.trim();
      if (fact.length < 8 || /^(?:do not|don.?t|never|avoid)\b/i.test(fact) || outOfSeason(fact, month)) continue;
      if ((noPrice && (PRICE.test(fact) || /\bprices?\b/i.test(fact))) || (oldOffer && DISCOUNT.test(fact))) continue;
      out.push(fact);
    }
  }
  return [...new Set(out)].slice(0, 25);
}

const flat = (s: string) => ` ${(s.toLowerCase().normalize("NFKC").match(/[\p{L}\p{M}\p{N}]+/gu) || []).join(" ")} `;

/** Where the reason an ad gives was found, word for word: the client's details, their website, or null when it is in neither. */
export function reasonSource(reason: string | null | undefined, claims: string, website: string[]): "details" | "website" | null {
  const r = flat(reason || "");
  if (r.trim().split(" ").length < 2) return null;
  if (claims.split("\n").some((l) => flat(l).includes(r))) return "details";
  return website.some((l) => flat(l).includes(r)) ? "website" : null;
}

/** What the team should know before drafting: facts that are left out, and what would make the ads stronger. */
export function draftNotes(d: Details, month = istMonth()) {
  const out: string[] = [];
  const over = outOfSeason(str(d.offers_now), month);
  if (over) out.push(`The saved offer mentions ${over}, which isn’t now, so ads leave it out. If there is a current offer, ask the client to add it on their Business details page.`);
  if (avoidsPrice(d)) out.push("This client asked us not to talk about price, so ads never show one.");
  if (!str(d.different)) out.push("We don’t know why buyers choose this client. Put a reason in the brief to make the ads stronger.");
  return out;
}

type Reel = { id: string; text: string };
const COMMON = new Set("with your from that this they them have will what when where which about into over more than their there just only bulk order orders team teams business whatsapp message".split(" "));
const topicWords = (s: string) => new Set(flat(s).trim().split(" ").filter((w) => w.length >= 4 && !COMMON.has(w)));

/** The ad and the existing reel that share most words, for when no ad uses a video yet. Null when no reel is about the same thing. */
export function matchReel(ads: Array<{ text: string; free: boolean }>, reels: Reel[]) {
  let best: { ad: number; reel: string; shared: number } | null = null;
  ads.forEach((a, ad) => {
    if (!a.free) return;
    const mine = topicWords(a.text);
    for (const r of reels) {
      const shared = [...topicWords(r.text)].filter((w) => mine.has(w)).length;
      if (shared && (!best || shared > best.shared)) best = { ad, reel: r.id, shared };
    }
  });
  return best as { ad: number; reel: string; shared: number } | null;
}

/** Drops the client's own phone number from an ad's text: the ad's button already opens the chat or the call. */
export function withoutNumber(text: string, numbers: string[]) {
  let out = text;
  for (const n of numbers) {
    const d = n.replace(/\D/g, "").slice(-10);
    if (d.length < 10) continue;
    const num = `(?:\\+?91[\\s-]?|0)?${d.split("").join("[\\s-]?")}`;
    out = out.replace(new RegExp(`(^|[.!?]\\s+)(whatsapp|call|message)\\s+(?:on\\s+)?${num}`, "gim"), "$1$2 us")
      .replace(new RegExp(`(?:\\s*[:(]|\\s+(?:on|at))?\\s*${num}\\)?`, "g"), "");
  }
  return out;
}
