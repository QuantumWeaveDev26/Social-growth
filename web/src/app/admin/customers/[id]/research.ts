"use server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { siteHost } from "@/lib/research";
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
  const mine = and(eq(schema.competitors.id, String(fd.get("competitorId"))), eq(schema.competitors.nicheId, nicheId));
  const on = fd.get("status") === "on";
  db.update(schema.competitors).set({ status: on ? "on" : "hidden" }).where(mine).run();
  if (on) db.update(schema.competitors).set({ source: "kept" }).where(and(mine, eq(schema.competitors.source, "ads"))).run();
  back(customerId);
}

/**
 * Saves the ticked list in one go. mode "add": ticked likely rivals are counted, the others hidden.
 * mode "drop": ticked doubtful ones are hidden, the others kept for good.
 */
export async function adminCheckRivals(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const nicheId = nicheOf(customerId);
  if (!nicheId) return;
  const add = fd.get("mode") === "add";
  const shown = fd.getAll("shown").map(String), ticked = new Set(fd.getAll("ticked").map(String));
  // only rows still in the state the page showed, so an old tab can't undo a newer choice
  const set = (ids: string[], v: { status?: string; source?: string }) => ids.length &&
    db.update(schema.competitors).set(v).where(and(eq(schema.competitors.nicheId, nicheId), eq(schema.competitors.status, add ? "review" : "on"), inArray(schema.competitors.id, ids))).run();
  const yes = shown.filter((id) => ticked.has(id)), no = shown.filter((id) => !ticked.has(id));
  if (add) { set(yes, { status: "on" }); set(no, { status: "hidden" }); }
  else { set(no, { source: "kept" }); set(yes, { status: "hidden" }); }
  back(customerId);
}

/** Stops counting new pages by their Facebook category. */
export async function adminClearPageTypes(fd: FormData) {
  await requireAdmin();
  const customerId = String(fd.get("customerId"));
  const nicheId = nicheOf(customerId);
  if (nicheId) db.update(schema.researchNiches).set({ pageTypes: "[]" }).where(eq(schema.researchNiches.id, nicheId)).run();
  back(customerId);
}
