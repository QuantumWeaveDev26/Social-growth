"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { setGenerationPaused } from "@/lib/jobs";

export async function retryJob(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("jobId"));
  db.update(schema.jobs).set({ status: "queued", attempts: 0, error: null, runAt: new Date() }).where(eq(schema.jobs.id, id)).run();
  const job = db.select().from(schema.jobs).where(eq(schema.jobs.id, id)).get();
  if (job?.type === "generate_item") {
    const { itemId } = JSON.parse(job.payload);
    db.update(schema.contentItems).set({ status: "planned", error: null }).where(eq(schema.contentItems.id, itemId)).run();
  }
  revalidatePath("/admin", "layout");
}

export async function setCustomerStatus(fd: FormData) {
  await requireAdmin();
  db.update(schema.customers).set({ status: String(fd.get("status")) }).where(eq(schema.customers.id, String(fd.get("customerId")))).run();
  revalidatePath("/admin", "layout");
}

export async function toggleGeneration(fd: FormData) {
  await requireAdmin();
  setGenerationPaused(String(fd.get("pause")) === "1");
  revalidatePath("/admin", "layout");
}

/** Runs one writing call (OpenAI) and one image (Google Flow, OpenAI fallback) on the server to confirm AI works. */
export async function runAiCheckAction() {
  await requireAdmin();
  const { queueAiCheck } = await import("@/lib/aicheck");
  const { enqueue } = await import("@/lib/jobs");
  queueAiCheck();
  enqueue("ai_check", {});
  revalidatePath("/admin");
}

/** Adds a client the team manages directly (no sign-up, no subscription): e.g. agency clients whose
 * ready-made content we only schedule. Returns to the new client's page. */
export async function adminCreateClient(fd: FormData) {
  await requireAdmin();
  const name = String(fd.get("name") || "").trim().slice(0, 120);
  if (!name) return;
  const c = db.insert(schema.customers).values({ businessName: name, status: "active", onboardStep: 99, postingTimes: JSON.stringify(["10:00", "18:30"]) }).returning().get();
  revalidatePath("/admin", "layout");
  redirect(`/admin/customers/${c.id}`);
}

/** Starts a 14-day free trial: a managed client + 14 AI image posts (drafts for the team) + first qualified leads. */
export async function adminCreateTrial(fd: FormData) {
  await requireAdmin();
  const s = (k: string, n = 600) => String(fd.get(k) || "").trim().slice(0, n);
  const name = s("name", 120);
  if (!name) return;
  const { istParts } = await import("@/lib/ready");
  const tomorrow = istParts(new Date(Date.now() + 86400e3)).day;
  const start = /^\d{4}-\d{2}-\d{2}$/.test(s("start")) ? s("start") : tomorrow;
  const time = /^\d{2}:\d{2}$/.test(s("time")) ? s("time") : "10:30";
  const audience = ["b2b", "b2c"].includes(s("audience")) ? s("audience") : "auto";
  const details = {
    industry: s("industry", 120), offer: s("offer", 1500), city: s("city", 200), audience: s("ideal", 800),
    whatsapp: s("whatsapp", 40), phone: s("phone", 40),
    trial: { start, time, posts: 14, lead_target: Math.min(8, Math.max(1, Number(s("leads") || 4))), audience, areas: s("areas", 300) || s("city", 200), ideal_customer: s("ideal", 800), status: "setting_up" },
  };
  const c = db.insert(schema.customers).values({
    businessName: name, status: "active", onboardStep: 99, details: JSON.stringify(details),
    websiteUrl: s("website", 300) || null, postingTimes: JSON.stringify([time]),
  }).returning().get();
  const { enqueue, setGenerationAllowed } = await import("@/lib/jobs");
  setGenerationAllowed(c.id, true); // trials run even while AI generation is paused for everyone else
  enqueue("trial_setup", { customerId: c.id }, { customerId: c.id });
  const { leadsReady } = await import("@/lib/leads");
  if (leadsReady()) enqueue("find_leads", { customerId: c.id }, { customerId: c.id });
  revalidatePath("/admin", "layout");
  redirect(`/admin/customers/${c.id}`);
}
