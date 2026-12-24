/**
 * What Meta refuses in a campaign, checked here before the client is asked to approve it, so an approved plan never has
 * to change afterwards. Limits are from Meta's Marketing API docs (basic targeting, Advantage+ audience, ad sets, call ads).
 */
import type { schema } from "@/db";
import type { Spec } from "./campaigns";
import { whatsappForMeta } from "./whatsappNumber";

/** Kilometres around a city that Meta accepts. */
export const RADIUS = { min: 17, max: 80, usual: 20 };
export const cityRadius = (km: unknown) => Math.min(RADIUS.max, Math.max(RADIUS.min, Math.round(Number(km)) || RADIUS.usual));

/** Advantage+ audience only takes a lowest age of 18-25 and a highest of 65. Other ages are used exactly, with it off. */
export const advantageAudience = (ageMin: number, ageMax: number) => ageMin >= 18 && ageMin <= 25 && ageMax === 65;

/** A phone number for a call button: country code and digits. Indian landlines and mobiles get 91. */
export function phoneForMeta(raw: unknown): string | null {
  const mobile = whatsappForMeta(raw);
  if (mobile) return mobile;
  const d = String(raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  return /^[1-8]\d{9}$/.test(d) ? `91${d}` : /^91[1-8]\d{9}$/.test(d) ? d : null;
}

/** A full web address, or null when it isn't one. */
export function webAddress(raw?: string | null) {
  const s = (raw || "").trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return /^[^\s]+\.[a-z]{2,}$/i.test(u.hostname) ? u.href : null;
  } catch { return null; }
}

type Ad = Pick<typeof schema.campaignAds.$inferSelect, "primaryText" | "headline">;
const DAY = 86400e3;

/** Problems to fix in the plan, in plain words; [] when it can go to the client. `today` is the date in India. */
export function planProblems(s: Spec, d: Record<string, unknown>, ads: Ad[], today: string): string[] {
  const out: string[] = [];
  if (s.locations?.length && !(s.radius_km >= RADIUS.min && s.radius_km <= RADIUS.max)) out.push(`The radius is ${s.radius_km} km. Meta allows ${RADIUS.min} to ${RADIUS.max} km around a city.`);
  if (!(s.age_min >= 18 && s.age_max <= 65 && s.age_min <= s.age_max)) out.push("Ages must be between 18 and 65, lowest first.");
  if (!s.start || !s.end) out.push("Set a start and an end date.");
  else if (s.start < today) out.push("The start date has passed. Choose a new one.");
  else if (Date.parse(s.end) - Date.parse(s.start) < DAY) out.push("The campaign must run for at least 2 days.");
  if (s.objective === "whatsapp" && !whatsappForMeta(d.whatsapp)) out.push("The client's details need one clear WhatsApp number.");
  if (s.objective === "calls" && !phoneForMeta(d.phone)) out.push("The client's details need one clear phone number for the call button.");
  if ((s.objective === "traffic" || s.objective === "awareness") && !webAddress(s.website)) out.push("Add the website people should land on.");
  ads.forEach((a, i) => { if (!a.primaryText?.trim() || !a.headline?.trim()) out.push(`Ad ${i + 1} needs a primary text and a headline.`); });
  return out;
}

/** Plain words for refusals a person has to solve in Meta, by Meta's error subcode or code. */
export const META_HELP: Record<number, string> = {
  1885183: "Meta refused the ad because our Meta app is still in development mode. Publish the app that made the ads token (its name is in Admin → Settings, Meta ads token), then try again",
  1815199: "The client's ad account can't use their Instagram account yet. In Meta Business settings, open Accounts, Instagram accounts, and connect the ad account to it, then try again",
  1815946: "Two of the places are too close together for this radius. Use one place, or fewer, and ask the client to approve again",
};
