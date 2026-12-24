/**
 * Fixed rules that sort the businesses a word search finds into likely rivals and the rest. No AI.
 * A likely rival is one whose own ads mention what the client sells, in the client's search words.
 */
const CITY = /^(bengaluru|bangalore|hyderabad|mumbai|delhi|chennai|pune|kolkata|ahmedabad|gurgaon|gurugram|noida|kochi|jaipur|india|near|me|in|for|the|and|of|best)$/;
/** Sells to businesses like the client's (machines, courses, franchises) instead of to their customers. */
const SUPPLIER = /\b(machines?|printers?|franchise|how to start|start (?:a|your)(?: own)?(?: \S+){0,4} (?:business|store|brand)|start designing)\b/i;

/** Too common to count as a sign on their own; they still count inside a whole search word. */
const WEAK = /^(compan|company|business|sport|service|shop|store|online|quality|new|price)/;

/** "T-Shirts", "tshirt" and "tees" all read the same, and hashtags run together, so words are compared without marks. */
const plain = (s: string) => s.toLowerCase().normalize("NFKC").replace(/\bt[\s-]?shirts?\b|\btees?\b/g, " tshirt ").replace(/personali[sz]ed/g, "custom").replace(/customers?/g, "client").replace(/['’-]/g, "");
/** The part of a word that stays the same: printing, printed and prints all become print. */
const stem = (w: string) => { const s = w.replace(/(?:ing|ed|es|s)$/, ""); return s.length >= 4 ? s : w; };

/** Each search word as the word parts an ad must have, without places: "t-shirt printing bengaluru" is [tshirt, print]. */
export function searchTerms(keywords: string[], nicheName = "") {
  const place = new Set(plain(nicheName.split(",").slice(1).join(" ")).split(/[^\p{L}\p{N}]+/u));
  return keywords.map((k) => plain(k).split(/[^\p{L}\p{N}]+/u).filter((w) => w && !CITY.test(w) && !place.has(w)).map(stem)).filter((t) => t.length);
}

/**
 * Whether one text (an ad, or a business name) mentions what the client sells: a whole search word, or two parts of
 * different ones ("uniform" and "t-shirt"), close together.
 */
export function mentions(terms: string[][], text: string) {
  const t = plain(text);
  const words = [...new Set(terms.flat())];
  return words.some((w) => {
    for (let at = t.indexOf(w); at >= 0; at = t.indexOf(w, at + 1)) {
      const near = t.slice(Math.max(0, at - 60), at + w.length + 60);
      const found = words.filter((x) => near.includes(x));
      if (found.filter((x) => !WEAK.test(x)).length >= 2 || terms.some((term) => term.every((x) => found.includes(x)))) return true;
    }
    return false;
  });
}

/** Whether a business looks like a rival, going by its name and the words of its ads. */
export function looksLikeRival(terms: string[][], name: string, ads: string[]) {
  if (!terms.length) return true;
  const sells = ads.filter((a) => mentions(terms, a));
  const supplier = ads.some((a) => SUPPLIER.test(a)) && !terms.some((t) => t.some((w) => SUPPLIER.test(w)));
  return !supplier && (sells.length > 0 || mentions(terms, name));
}
