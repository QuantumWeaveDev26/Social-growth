/** Turns the research report into a few plain sentences, with fixed rules. No AI. */
import type { HookType } from "./adHooks";
import type { HookCard, ResearchReport } from "./research";

/** How a competitor opens the ad, and what to try because of it. */
export const OPENING: Record<Exclude<HookType, "other">, { with: string; tip: string }> = {
  offer: { with: "a price or an offer", tip: "Put your price or offer in the first line." },
  urgency: { with: "a deadline", tip: "Give a real last date or a limited number in the first line." },
  before_after: { with: "a before and after", tip: "Show one real before and after." },
  proof: { with: "customer proof", tip: "Open with a real customer number or review." },
  question: { with: "a question", tip: "Open with a question your buyer is already asking." },
  problem: { with: "a problem the buyer has", tip: "Name one problem your buyer has, then show how you fix it." },
  how_to: { with: "a tip", tip: "Teach one useful tip before you sell." },
  new: { with: "something new", tip: "Lead with what is new." },
  local: { with: "the area they serve", tip: "Name your city or area in the first line." },
  occasion: { with: "a festival or occasion", tip: "Tie the ad to the next festival or occasion." },
  audience: { with: "the kind of buyer it is for", tip: "Say who it is for in the first line, such as teams, offices or events." },
  range: { with: "their product range", tip: "Show your range in one ad." },
};
const FORMAT: Record<string, { is: string; tip: string }> = {
  video: { is: "videos", tip: "Make it a video." },
  image: { is: "single pictures", tip: "Use one strong picture." },
  carousel: { is: "sets of pictures", tip: "Use a set of pictures people can swipe." },
};

/** The most common value and how often it comes up. */
function top(values: string[]) {
  const n = values.reduce((m, v) => m.set(v, (m.get(v) || 0) + 1), new Map<string, number>());
  return [...n].sort((a, b) => b[1] - a[1])[0] as [string, number] | undefined;
}

/** The strongest ad of each business; one that opens in a way we can name comes first when scores tie. */
function strongest(r: ResearchReport) {
  const best: HookCard[] = [];
  for (const h of [...r.working].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || Number(a.type === "other") - Number(b.type === "other") || (b.days ?? 0) - (a.days ?? 0))) if (!best.some((b) => b.competitor === h.competitor)) best.push(h);
  return best;
}

/** Why an ad should be a video, in plain words, or null when videos don't lead. */
export function videosLead(r: ResearchReport) {
  const best = strongest(r), running = r.hooks.filter((h) => h.active);
  const share = (list: HookCard[]) => list.length >= 3 && list.filter((h) => h.format === "video").length * 2 > list.length;
  if (share(best)) return "Most of the strongest ads from similar businesses are videos";
  return share(running) ? "Most ads from similar businesses are videos" : null;
}

export function plainReport(r: ResearchReport) {
  const running = r.hooks.filter((h) => h.active);
  const businesses = new Set(running.map((h) => h.competitor)).size;
  // each business counts once per way of opening, so one big advertiser can't decide the answer
  const openings = new Map<HookType, Set<string>>();
  for (const h of running) if (h.type !== "other") openings.set(h.type, (openings.get(h.type) || new Set<string>()).add(h.competitor));
  const common = [...openings].sort((a, b) => b[1].size - a[1].size)[0];
  const format = top(running.map((h) => h.format));
  const priced = new Set(r.offers.map((h) => h.competitor)).size;

  const doing: string[] = [];
  if (common && common[1].size >= 2) doing.push(`${common[1].size} of ${businesses} businesses open an ad with ${OPENING[common[0] as Exclude<HookType, "other">].with}.`);
  if (format && FORMAT[format[0]] && format[1] * 2 > running.length) doing.push(`Most of their ads are ${FORMAT[format[0]].is}.`);
  if (businesses) doing.push(priced ? `${priced} of ${businesses} write a price or an offer in the ad.` : "None of them write a price or an offer in the ad.");

  const best = strongest(r);
  const bestType = top(best.filter((h) => h.type !== "other").map((h) => h.type));
  const bestFormat = top(best.map((h) => h.format));

  const works = best.length
    ? [
      bestType && bestType[1] >= 2 ? `Of the ${best.length} strongest ads, ${bestType[1]} open with ${OPENING[bestType[0] as Exclude<HookType, "other">].with}.` : `${best.length} ${best.length === 1 ? "business has an ad" : "businesses have ads"} that look strong.`,
      `The longest has run for ${Math.max(...best.map((h) => h.days ?? 0))} days. Businesses usually stop paying for ads that bring nothing, so a long run is a good sign.`,
    ]
    : ["Nothing stands out yet. Most of these ads are too new to judge."];

  const tips: string[] = [];
  if (bestType && bestType[1] >= 2) tips.push(OPENING[bestType[0] as Exclude<HookType, "other">].tip);
  if (bestFormat && FORMAT[bestFormat[0]] && best.length >= 3 && bestFormat[1] * 2 > best.length) tips.push(FORMAT[bestFormat[0]].tip);
  if (businesses >= 5 && priced * 3 <= businesses) tips.push("Try showing a starting price or minimum order. Few of them do, so it could help you stand out.");
  else if (priced * 2 > businesses) tips.push("Show your price or offer too. Most of them do, so buyers will compare.");

  return { doing, works, tips, examples: best.slice(0, 3), few: businesses < 5 ? businesses : null };
}
