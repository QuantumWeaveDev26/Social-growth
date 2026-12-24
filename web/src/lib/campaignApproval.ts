/**
 * What the client approved, as a fingerprint: the plan (budget, dates, audience) plus every ad's file and words.
 * An approval only counts while the campaign still matches it, so any later change needs a new approval.
 * The same idea guards Meta: settingsFingerprint is saved when the campaign is built there, so a changed plan can't go
 * live on the old budget or audience.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { absPath } from "./storage";
import { whatsappForMeta } from "./whatsappNumber";
import type { Spec } from "./campaigns";

type Campaign = typeof schema.campaigns.$inferSelect;
type Ad = typeof schema.campaignAds.$inferSelect;

const hash = (v: unknown) => crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 32);
const parse = (c: Pick<Campaign, "spec">) => JSON.parse(c.spec || "{}") as Spec;
const adsOf = (campaignId: string) => db.select().from(schema.campaignAds).where(eq(schema.campaignAds.campaignId, campaignId)).all();

/** Size and time of the file, so replacing a post's image under the same name counts as a change. */
export function fileStamp(rel: string) {
  try { const s = fs.statSync(absPath(rel)); return `${s.size}:${Math.round(s.mtimeMs)}`; } catch { return ""; }
}

/** The settings that are sent to Meta: goal, money, dates, audience, link. */
export function settingsFingerprint(s: Spec) {
  return hash([s.objective, s.daily_budget_inr, s.start, s.end, s.locations || [], s.radius_km, s.age_min, s.age_max, s.website || ""]);
}

export function campaignFingerprint(c: Campaign, ads: Ad[] = adsOf(c.id)) {
  const list = [...ads].sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((a) => [a.id, a.kind, a.mediaPath, fileStamp(a.mediaPath), a.primaryText || "", a.headline || "", a.description || ""]);
  return hash([settingsFingerprint(parse(c)), list]);
}

/** True only when the client approved exactly what the campaign contains now. */
export function approvalValid(c: Campaign, ads?: Ad[]) {
  const s = parse(c);
  return !!s.client_approved_at && !!s.approved_fingerprint && s.approved_fingerprint === campaignFingerprint(c, ads);
}

/** True when this ad was uploaded to Meta with the file it has now. */
export const adInMeta = (s: Spec, a: Ad) => !!a.metaAdId && s.meta_files?.[a.id] === fileStamp(a.mediaPath);

/** The number a WhatsApp campaign opens, in Meta's form; null for other goals or when the client gave no clear number. */
export function campaignWhatsapp(c: Pick<Campaign, "customerId" | "spec">) {
  if (parse(c).objective !== "whatsapp") return null;
  const row = db.select({ details: schema.customers.details }).from(schema.customers).where(eq(schema.customers.id, c.customerId)).get();
  return whatsappForMeta(JSON.parse(row?.details || "{}").whatsapp);
}

/** True when the ad set in Meta opens another number than the client's details have now. */
export function whatsappChanged(c: Campaign) {
  const built = parse(c).meta_whatsapp;
  return !!built && parse(c).objective === "whatsapp" && built !== campaignWhatsapp(c);
}

/** True when what's in Meta doesn't match the plan and ads here (settings changed, or ads not uploaded yet). */
export function needsBuild(c: Campaign, ads: Ad[] = adsOf(c.id)) {
  return !c.metaCampaignId || !c.metaAdsetId || parse(c).meta_settings !== settingsFingerprint(parse(c)) || whatsappChanged(c) || ads.some((a) => !adInMeta(parse(c), a));
}

/** Records an approval of the campaign as it is now. */
export function approvedSpec(c: Campaign, by: string): string {
  return JSON.stringify({ ...parse(c), client_approved_at: new Date().toISOString(), approved_by: by, approved_fingerprint: campaignFingerprint(c) });
}

/** Call after the team edits a campaign: an approval that no longer matches is dropped and the campaign goes back to draft. */
export function dropStaleApproval(campaignId: string) {
  const c = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)).get();
  if (!c) return false;
  const s = parse(c);
  if (!s.client_approved_at || approvalValid(c)) return false;
  delete s.client_approved_at; delete s.approved_by; delete s.approved_fingerprint;
  const status = ["approved", "in_meta", "paused"].includes(c.status) ? "draft" : c.status;
  db.update(schema.campaigns).set({ spec: JSON.stringify(s), status, updatedAt: new Date() }).where(eq(schema.campaigns.id, campaignId)).run();
  return true;
}
