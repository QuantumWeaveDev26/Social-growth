"use server";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { enqueue } from "@/lib/jobs";
import { notify } from "@/lib/notify";

const back = (id: string) => revalidatePath(`/admin/customers/${id}`);

/** Approve / reject a lead, or edit its suggested message. Approved leads appear on the client's Leads page. */
export async function adminLeadDecision(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("leadId"));
  const customerId = String(fd.get("customerId"));
  const decision = String(fd.get("decision"));
  const lead = db.select().from(schema.leads).where(and(eq(schema.leads.id, id), eq(schema.leads.customerId, customerId))).get();
  if (!lead) return;
  const msg = fd.get("firstMessage");
  const set: Partial<typeof schema.leads.$inferInsert> = {};
  if (typeof msg === "string") set.firstMessage = msg.trim().slice(0, 2000) || null;
  if (decision === "approve") set.status = "approved";
  if (decision === "reject") set.status = "rejected";
  if (decision === "review") set.status = "review";
  db.update(schema.leads).set(set).where(eq(schema.leads.id, id)).run();
  if (decision === "approve") {
    notify(customerId, { kind: "welcome", email: true, dedupeKey: `lead:${id}`, link: "/app/leads", cta: "See the lead", title: `New lead for you: ${lead.name}`, body: `We found a business that may need what you sell, with the source and a suggested first message.\n\n${lead.signal || ""}` });
  }
  back(customerId);
}

/** Runs the lead finder again for this client (about ₹5–15 of AI per run). */
export async function adminFindLeads(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const count = Math.min(8, Math.max(1, Number(fd.get("count") || 4)));
  enqueue("find_leads", { customerId, count }, { customerId });
  back(customerId);
}

/** Marks a trial as converted to a paid client (stops the trial reminders and end-of-trial actions). */
export async function adminTrialConverted(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  if (!c) return;
  const d = JSON.parse(c.details || "{}");
  if (d.trial) d.trial.status = "converted";
  db.update(schema.customers).set({ details: JSON.stringify(d) }).where(eq(schema.customers.id, customerId)).run();
  back(customerId);
}
