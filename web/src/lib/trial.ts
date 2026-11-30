/**
 * 14-day free trial (sales tool, separate from paid plans).
 * A trial client is a managed client (no subscription) with details.trial set. During the trial BrandMint:
 *   1. makes 14 AI image posts (one a day) that land as drafts in Admin → Ready-made content for the team to
 *      review, edit and schedule; the normal worker then posts them to the client's Facebook + Instagram;
 *   2. finds the first 3-4 qualified leads (src/lib/leads.ts), which the team approves before the client sees them.
 * When the trial ends nothing more is scheduled and the client is invited to continue.
 */
import { and, eq, gt, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { chatJson } from "./ai";
import { buildBrandProfile, businessFacts } from "./engine";
import { knowledgeFor } from "./knowledge";
import { enqueue } from "./jobs";
import { READY_PLAN, istDate } from "./ready";
import { notify } from "./notify";

type StepFn = (s: string) => void;
export const TRIAL_DAYS = 14;

export type Trial = {
  start: string; // YYYY-MM-DD (IST), first post day
  time: string; // HH:MM IST posting time
  posts: number;
  lead_target: number;
  audience: "auto" | "b2b" | "b2c";
  areas: string;
  ideal_customer: string;
  status?: "setting_up" | "running" | "ended" | "converted";
  ended_at?: string;
};

export function trialOf(c: { details: string | null } | undefined | null): Trial | null {
  if (!c) return null;
  const d = JSON.parse(c.details || "{}");
  return d.trial ? (d.trial as Trial) : null;
}
export function trialEnd(t: Trial) {
  return new Date(istDate(t.start, "23:59")!.getTime() + (TRIAL_DAYS - 1) * 86400e3);
}
export function trialDaysLeft(t: Trial) {
  return Math.max(0, Math.ceil((trialEnd(t).getTime() - Date.now()) / 86400e3));
}
function patchTrial(customerId: string, patch: Partial<Trial>) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  if (!c) return;
  const d = JSON.parse(c.details || "{}");
  d.trial = { ...(d.trial || {}), ...patch };
  db.update(schema.customers).set({ details: JSON.stringify(d) }).where(eq(schema.customers.id, customerId)).run();
}

/** Job "trial_setup": brand profile → 14 post ideas → one AI post per day as drafts for the team. */
export async function setupTrial(customerId: string, step: StepFn = () => {}) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  const t = trialOf(c);
  if (!c || !t) throw new Error("not a trial client");
  const hasProfile = db.select({ id: schema.brandProfiles.id }).from(schema.brandProfiles).where(eq(schema.brandProfiles.customerId, customerId)).get();
  if (!hasProfile) { step("Writing the brand profile"); await buildBrandProfile(customerId, step); }
  const profile = db.select().from(schema.brandProfiles).where(eq(schema.brandProfiles.customerId, customerId)).all().sort((a, b) => b.version - a.version)[0];

  const existing = db.select({ id: schema.contentItems.id }).from(schema.contentItems)
    .where(and(eq(schema.contentItems.customerId, customerId), eq(schema.contentItems.planId, READY_PLAN), eq(schema.contentItems.pillar, "Trial"))).all().length;
  const n = Math.max(0, (t.posts || TRIAL_DAYS) - existing);
  if (n > 0) {
    step(`Choosing ${n} post ideas`);
    const { data } = await chatJson<{ items: Array<Record<string, string>> }>(
      `${knowledgeFor("month_plan")}\n\nYou plan a 14-day FREE TRIAL of social media posts for a small business. Each day gets one single-image post for Facebook and Instagram. The goal is to show the owner quality fast: mix trust (real work, proof, team), problem → solution → outcome posts, a clear offer, and helpful tips; every post ends with ONE call to action (WhatsApp/DM/call, whichever the business uses). Only use the business facts given. Return JSON {"items":[{"type":"post","pillar":"","topic":"","angle":"","hook":"","on_image_text":"3-8 words","visual":"what the image shows","cta":""}]}.\n\nBRAND PROFILE:\n${profile?.profileMd || ""}`,
      `${businessFacts(c)}\n\nPOSTS NEEDED: ${n}\nPILLARS: ${profile?.pillars || "[]"}`,
    );
    const ideas = (data.items || []).slice(0, n);
    ideas.forEach((idea, i) => {
      const day = existing + i;
      const when = new Date(istDate(t.start, t.time || "10:30")!.getTime() + day * 86400e3);
      const row = db.insert(schema.contentItems).values({
        customerId, planId: READY_PLAN, type: "post", slotAt: when, pillar: "Trial",
        brief: JSON.stringify({ ...idea, type: "post", trial_day: day + 1 }), status: "planned",
      }).returning().get();
      enqueue("generate_item", { itemId: row.id }, { customerId, runAt: new Date(Date.now() + i * 3000) });
    });
  }
  patchTrial(customerId, { status: "running" });
}

/** Daily: remind the team two days before a trial ends; when it ends, stop anything still scheduled and tell everyone. */
export function trialDaily() {
  const all = db.select().from(schema.customers).all();
  let reminded = 0, ended = 0;
  for (const c of all) {
    const t = trialOf(c);
    if (!t || t.status === "ended" || t.status === "converted") continue;
    const left = trialDaysLeft(t);
    const admins = db.select().from(schema.users).where(eq(schema.users.role, "admin")).all();
    if (left <= 2 && left > 0) {
      for (const a of admins) notify(null, { kind: "approvals_due", email: true, dedupeKey: `trial_ending:${c.id}:${a.id}`, link: `/admin/customers/${c.id}`, cta: "Open the client", title: `${c.businessName}: trial ends in ${left} day${left === 1 ? "" : "s"}`, body: `Their 14-day trial ends soon. A good moment to call them about continuing with a plan.` }, a.id);
      reminded++;
    }
    if (left <= 0) {
      // nothing posts after the trial: scheduled items go back to drafts
      db.update(schema.contentItems).set({ status: "ready_draft", error: "Trial ended", updatedAt: new Date() })
        .where(and(eq(schema.contentItems.customerId, c.id), inArray(schema.contentItems.status, ["approved", "scheduled"]), gt(schema.contentItems.slotAt, new Date()))).run();
      patchTrial(c.id, { status: "ended", ended_at: new Date().toISOString() });
      notify(c.id, { kind: "renewed", email: true, dedupeKey: `trial_ended:${c.id}`, link: "/app/schedule", cta: "See your results", title: "Your free trial has ended", body: `Thanks for trying BrandMint AI. Your trial posts and leads stay in your account.\n\nTo keep posting every day and get more leads, reply to this email or message us on WhatsApp and we’ll set up your plan.` });
      for (const a of admins) notify(null, { kind: "approvals_due", email: true, dedupeKey: `trial_ended_admin:${c.id}:${a.id}`, link: `/admin/customers/${c.id}`, cta: "Open the client", title: `${c.businessName}: trial ended`, body: "Posting has stopped. Follow up to convert them to a plan." }, a.id);
      ended++;
    }
  }
  return { reminded, ended };
}
