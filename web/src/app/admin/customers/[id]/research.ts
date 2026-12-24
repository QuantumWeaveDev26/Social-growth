"use server";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { parseKeywords, siteHost } from "@/lib/research";
import { startCollection } from "@/lib/researchRun";

const back = (id: string) => revalidatePath(`/admin/customers/${id}`);
const nicheOf = (customerId: string) => db.select({ id: schema.customers.nicheId }).from(schema.customers).where(eq(schema.customers.id, customerId)).get()?.id || null;

/** Saves the client's niche (name and search words), or creates it. */
export async function adminSaveNiche(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const name = String(fd.get("name") || "").trim().slice(0, 120);
  const keywords = [...new Set(String(fd.get("keywords") || "").split(/\n|,/).map((k) => k.trim().slice(0, 80)).filter(Boolean))].slice(0, 5);
  if (!name || !keywords.length) return;
  const set = { name, keywords: JSON.stringify(keywords) };
  const id = nicheOf(customerId);
  if (id) db.update(schema.researchNiches).set(set).where(eq(schema.researchNiches.id, id)).run();
  else {
    const n = db.insert(schema.researchNiches).values(set).returning().get();
    db.update(schema.customers).set({ nicheId: n.id }).where(eq(schema.customers.id, customerId)).run();
  }
  back(customerId);
}

/** Puts the client in a niche another client already has, or takes them out of theirs. */
export async function adminPickNiche(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const id = String(fd.get("nicheId") || "") || null;
  if (id && !db.select().from(schema.researchNiches).where(eq(schema.researchNiches.id, id)).get()) return;
  db.update(schema.customers).set({ nicheId: id }).where(eq(schema.customers.id, customerId)).run();
  back(customerId);
}

/** Includes the niche in the weekly collection, or leaves it out. */
export async function adminToggleCollect(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const id = nicheOf(customerId);
  if (id) db.update(schema.researchNiches).set({ collect: fd.get("on") === "1" }).where(eq(schema.researchNiches.id, id)).run();
  back(customerId);
}

/** Runs the niche's searches that are due now, through n8n. */
export async function adminCollectNow(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const id = nicheOf(customerId);
  if (id) await startCollection(id);
  back(customerId);
}

export async function adminAddCompetitor(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const nicheId = nicheOf(customerId);
  const name = String(fd.get("name") || "").trim().slice(0, 120);
  const pageId = String(fd.get("pageId") || "").trim();
  if (!nicheId || !name || (pageId && !/^\d{5,25}$/.test(pageId))) return;
  const website = siteHost(String(fd.get("website") || "").trim()) || null;
  const same = db.select().from(schema.competitors).where(eq(schema.competitors.nicheId, nicheId)).all()
    .find((c) => (pageId && c.metaPageId === pageId) || c.name.toLowerCase() === name.toLowerCase());
  if (same) db.update(schema.competitors).set({ source: "manual", status: "on", metaPageId: pageId || same.metaPageId, website: website || same.website }).where(eq(schema.competitors.id, same.id)).run();
  else db.insert(schema.competitors).values({ nicheId, name, metaPageId: pageId || null, website, source: "manual", status: "on" }).run();
  back(customerId);
}

/** Counts a page as a competitor, or hides it (its ads leave every report and score). */
export async function adminSetCompetitor(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const nicheId = nicheOf(customerId);
  if (!nicheId) return;
  db.update(schema.competitors).set({ status: fd.get("status") === "on" ? "on" : "hidden" })
    .where(and(eq(schema.competitors.id, String(fd.get("competitorId"))), eq(schema.competitors.nicheId, nicheId))).run();
  back(customerId);
}

/** Counts every page of one Facebook category as a competitor, now and in later weeks. Hidden pages stay hidden. */
export async function adminAcceptPageType(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const nicheId = nicheOf(customerId);
  const type = String(fd.get("type") || "").trim().slice(0, 80);
  const niche = nicheId && db.select().from(schema.researchNiches).where(eq(schema.researchNiches.id, nicheId)).get();
  if (!niche || !type) return;
  db.update(schema.researchNiches).set({ pageTypes: JSON.stringify([...new Set([...parseKeywords(niche.pageTypes), type])]) }).where(eq(schema.researchNiches.id, niche.id)).run();
  db.update(schema.competitors).set({ status: "on" })
    .where(and(eq(schema.competitors.nicheId, niche.id), sql`lower(${schema.competitors.category}) = ${type.toLowerCase()}`, eq(schema.competitors.status, "review"))).run();
  back(customerId);
}
