"use server";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin, hashPassword } from "@/lib/auth";
import { notify } from "@/lib/notify";

export type TeamResult = { ok: boolean; msg: string; link?: string } | null;

const back = () => revalidatePath("/admin/team");
const randomHash = () => hashPassword(crypto.randomBytes(24).toString("hex"));

/** Makes a one-time set-password link (3 days). Emails it only when asked; the page always shows it to copy. */
function makeLink(userId: string, email: boolean) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 72 * 3600e3);
  db.insert(schema.passwordResets).values({ userId, tokenHash: crypto.createHash("sha256").update(token).digest("hex"), expiresAt }).run();
  if (email) notify(null, {
    kind: "password_reset", email: true, link: `/reset?token=${token}`, cta: "Set my password",
    title: "Your BrandMint AI admin login",
    body: "You've been added to the BrandMint AI team. Choose a password to sign in to the admin.\n\nThis link works for 3 days and only once.",
  }, userId);
  return `${process.env.APP_URL || "http://localhost:3000"}/reset?token=${token}`;
}

/** Adds a person as an admin with their own login. They set their own password from the link. */
export async function addTeamMember(_: TeamResult, fd: FormData): Promise<TeamResult> {
  await requireAdmin();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const name = String(fd.get("name") || "").trim() || email.split("@")[0];
  const sendEmail = fd.get("sendEmail") === "1";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, msg: "Enter a valid email" };
  const existing = db.select().from(schema.users).where(eq(schema.users.email, email)).get();
  let userId: string;
  if (existing?.role === "admin") return { ok: false, msg: "This person is already on the team" };
  if (existing && existing.role !== "removed") return { ok: false, msg: "This email is a client login. Use a different email for admin access." };
  if (existing) {
    // re-adding someone who was removed: fresh password and sessions
    db.update(schema.users).set({ role: "admin", name, passwordHash: await randomHash(), sessionVersion: existing.sessionVersion + 1 }).where(eq(schema.users.id, existing.id)).run();
    userId = existing.id;
  } else {
    userId = db.insert(schema.users).values({ email, name, role: "admin", passwordHash: await randomHash() }).returning().get().id;
  }
  const link = makeLink(userId, sendEmail);
  back();
  return { ok: true, msg: `${name} added.${sendEmail ? " The link was emailed too." : " Share this link with them; it works once, for 3 days:"}`, link };
}

/** A new set-password link for an admin who hasn't set one yet or forgot it. */
export async function newTeamLink(_: TeamResult, fd: FormData): Promise<TeamResult> {
  await requireAdmin();
  const u = db.select().from(schema.users).where(and(eq(schema.users.id, String(fd.get("userId"))), eq(schema.users.role, "admin"))).get();
  if (!u) return { ok: false, msg: "Not found" };
  return { ok: true, msg: "New link (works once, for 3 days):", link: makeLink(u.id, false) };
}

/** Takes admin access away: signs them out everywhere and scrambles the password. The row stays for history. */
export async function removeTeamMember(_: TeamResult, fd: FormData): Promise<TeamResult> {
  const me = await requireAdmin();
  const id = String(fd.get("userId"));
  if (id === me.id) return { ok: false, msg: "You can't remove yourself" };
  const u = db.select().from(schema.users).where(and(eq(schema.users.id, id), eq(schema.users.role, "admin"))).get();
  if (!u) return { ok: false, msg: "Not found" };
  const others = db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.role, "admin"), ne(schema.users.id, id))).all();
  if (!others.length) return { ok: false, msg: "There must be at least one admin" };
  db.update(schema.users).set({ role: "removed", passwordHash: await randomHash(), sessionVersion: u.sessionVersion + 1 }).where(eq(schema.users.id, id)).run();
  back();
  return { ok: true, msg: `${u.name} removed` };
}
