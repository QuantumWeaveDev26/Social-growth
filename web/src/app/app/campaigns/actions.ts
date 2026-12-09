"use server";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireCustomer } from "@/lib/auth";
import { notify } from "@/lib/notify";

/** Client approves a campaign or asks for changes. Admins are told either way. */
export async function clientCampaignDecision(fd: FormData) {
  const { customer, user } = await requireCustomer();
  const id = String(fd.get("campaignId"));
  const camp = db.select().from(schema.campaigns).where(and(eq(schema.campaigns.id, id), eq(schema.campaigns.customerId, customer.id))).get();
  if (!camp || camp.status !== "client_review") return;
  const note = String(fd.get("note") || "").trim().slice(0, 1000);
  const s = JSON.parse(camp.spec || "{}");
  const approve = String(fd.get("decision")) === "approve";
  if (approve) { s.client_approved_at = new Date().toISOString(); s.approved_by = `${user.name} (${user.email})`; }
  db.update(schema.campaigns).set({ spec: JSON.stringify(s), status: approve ? "approved" : "changes_requested", clientNote: note || camp.clientNote, updatedAt: new Date() }).where(eq(schema.campaigns.id, id)).run();
  const admins = db.select().from(schema.users).where(eq(schema.users.role, "admin")).all();
  for (const a of admins) notify(null, {
    kind: "approvals_due", email: true, dedupeKey: `campaign_decision:${id}:${Date.now()}:${a.id}`, link: `/admin/customers/${customer.id}`, cta: "Open the client",
    title: `${customer.businessName} ${approve ? "approved" : "asked for changes to"} the campaign "${camp.name}"`,
    body: approve ? `Next: create it in Meta (paused) if not done, then Go live.${note ? `\n\nTheir note: ${note}` : ""}` : `Their note: ${note || "(no note)"}`,
  }, a.id);
  revalidatePath("/app/campaigns");
}
