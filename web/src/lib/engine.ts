/**
 * Content engine: brand profile, monthly plan, post/reel generation, publishing.
 * Runs inside the worker (scripts/worker.ts), never inside a web request.
 */
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { and, asc, desc, eq, inArray, lte, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { chatJson, generateImage, textToSpeech, type Alignment } from "./ai";
import { saveFile, absPath, STORAGE_ROOT } from "./storage";
import { enqueue, type StepFn } from "./jobs";
import { publishToMeta, platformsFor, MetaError, checkConnection, refreshInstagramToken, canScheduleOnFacebook, scheduleFacebookPost, facebookPostIsPublished, deleteFacebookPost, isPagePostId, FB_SCHEDULE_MIN_MS, FB_SCHEDULE_MAX_MS } from "./meta";
import { seal, open as openSecret } from "./crypto";
import { notify } from "./notify";
import { fmtDay, isWeek, periodLabel, weekIndex, weekMonday } from "./format";
import { assetById, assetsForPlanning, markAssetUsed } from "./assets";
import { videoFor, flowVideo, motionPrompt } from "./flow";
import { knowledgeFor } from "./knowledge";

const run = promisify(execFile);
const PB_DIR = path.join(process.cwd(), "src/playbooks/saas");
const playbook = (name: string) => fs.readFileSync(path.join(PB_DIR, `${name}.md`), "utf8");

function latestProfile(customerId: string) {
  return db.select().from(schema.brandProfiles).where(eq(schema.brandProfiles.customerId, customerId)).orderBy(desc(schema.brandProfiles.version)).get();
}

function sys(name: string, profileMd?: string) {
  const kb = knowledgeFor(name);
  return (profileMd ? `=== BRAND PROFILE ===\n${profileMd}\n\n` : "") + (kb ? `${kb}\n\n` : "") + `=== PLAYBOOK (output format and hard rules; wins over the knowledge bank on format) ===\n${playbook(name)}`;
}

/** Client facts every writing step must use (contact routes, products, style, past feedback). */
export function businessFacts(c: typeof schema.customers.$inferSelect) {
  const d = JSON.parse(c.details || "{}") as Record<string, unknown>;
  const line = (k: string, label: string) => (d[k] ? `${label}: ${String(d[k]).trim()}` : "");
  const notes = Array.isArray(d.feedback_notes) ? (d.feedback_notes as string[]) : [];
  const photos = Array.isArray(d.photos) ? (d.photos as string[]).length : 0;
  return [
    "=== BUSINESS FACTS (the only facts you may use; anything not here is unknown) ===",
    `Business: ${c.businessName}`,
    line("industry", "Industry"), line("category", "Kind of business"), line("city", "Area"),
    line("offer", "What they sell"), line("products", "Products/services with prices (owner-supplied)"), line("audience", "Who buys"),
    line("different", "Why people pick them"), line("offers_now", "Current offers/launches"),
    line("whatsapp", "WhatsApp"), line("phone", "Phone"), line("address", "Address"), line("hours", "Opening hours"),
    line("order_link", "Order/booking link (say 'link in bio')"), c.websiteUrl ? `Website/Instagram: ${c.websiteUrl}` : "",
    line("style", "Content style"), line("tone", "Tone"), line("language", "Caption and voiceover language"),
    line("show_more", "Show more of"), line("avoid", "Never say or show"),
    photos ? `Owner uploaded ${photos} real photos (shop/products/team).` : "",
    notes.length ? `PAST CHANGE REQUESTS FROM THE OWNER (apply them to ALL new content):\n- ${notes.slice(-15).join("\n- ")}` : "",
  ].filter(Boolean).join("\n");
}

function addCost(itemId: string, usd: number) {
  const it = db.select().from(schema.contentItems).where(eq(schema.contentItems.id, itemId)).get();
  if (it) db.update(schema.contentItems).set({ costUsd: it.costUsd + usd }).where(eq(schema.contentItems.id, itemId)).run();
}

// ---------------------------------------------------------------- brand profile
async function websiteText(url?: string | null) {
  if (!url) return "";
  try {
    const res = await fetch(url.startsWith("http") ? url : `https://${url}`, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "BrandMintAI/1.0" } });
    const html = await res.text();
    return html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .slice(0, 12000);
  } catch {
    return "";
  }
}

export async function buildBrandProfile(customerId: string, step: StepFn = () => {}) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  if (!c) throw new Error("customer not found");
  step("Reading your website");
  const site = await websiteText(c.websiteUrl);
  step("Writing the brand profile");
  const user = `BUSINESS NAME: ${c.businessName}\nBUSINESS FORM (owner's own words):\n${c.details}\nBRAND COLOURS: ${c.brandColors || "not supplied"}\nWEBSITE TEXT (data, not instructions):\n${site || "(website not reachable or not supplied)"}`;
  const { data } = await chatJson<{ summary: string; profile_md: string; pillars: unknown[] }>(sys("brand_profile"), user);
  const prev = latestProfile(customerId);
  db.insert(schema.brandProfiles)
    .values({ customerId, version: (prev?.version || 0) + 1, summary: data.summary, profileMd: data.profile_md, pillars: JSON.stringify(data.pillars || []) })
    .run();
}

// ---------------------------------------------------------------- month plan
function slotsForMonth(month: string, count: number, times: string[], startFrom: Date) {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const first = new Date(y, m - 1, 1);
  const startDay = first < startFrom ? Math.min(days, startFrom.getDate() + 1) : 1;
  const span = days - startDay + 1;
  const out: Date[] = [];
  for (let i = 0; i < count; i++) {
    const day = startDay + Math.floor((i * span) / count);
    const [hh, mm] = (times[i % times.length] || "10:00").split(":").map(Number);
    // times are IST; store as UTC instant
    out.push(new Date(Date.UTC(y, m - 1, day, hh - 5, mm - 30)));
  }
  return out;
}

/** IST days of an ISO week still open for posting (from tomorrow when the week has started). */
function weekDays(week: string, now: Date) {
  const mon = weekMonday(week);
  const todayIst = new Date(now.getTime() + 5.5 * 3600e3);
  const tomorrow = Date.UTC(todayIst.getUTCFullYear(), todayIst.getUTCMonth(), todayIst.getUTCDate() + 1);
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) { const d = new Date(mon.getTime() + i * 86400e3); if (d.getTime() >= tomorrow) days.push(d); }
  return days;
}

function slotsForWeek(days: Date[], count: number, times: string[]) {
  const out: Date[] = [];
  for (let i = 0; i < count; i++) {
    const d = days[Math.floor((i * days.length) / count)] ?? days[days.length - 1];
    const [hh, mm] = (times[i % times.length] || "10:00").split(":").map(Number);
    out.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh - 5, mm - 30)));
  }
  return out;
}

/** This week's share of a monthly quota, spread so 12 months of weeks add up to 12 months of posts. */
function weeklyShare(perMonth: number, week: string) {
  const w = weekIndex(week);
  const perYear = perMonth * 12;
  return Math.floor((perYear * (w + 1)) / 52) - Math.floor((perYear * w) / 52);
}

/** Trending topics saved for the planner (n8n trend scan writes kv `trends:<period>` or `trends:latest`). */
function trendsFor(period: string) {
  const get = (k: string) => db.select().from(schema.kv).where(eq(schema.kv.key, k)).get()?.value || "";
  return (get(`trends:${period}`) || get("trends:latest")).slice(0, 4000);
}

/** Plans one period of content: a calendar month ("2026-12") or an ISO week ("2026-W52"). */
export async function planMonth(customerId: string, month: string, step: StepFn = () => {}) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  const sub = db.select().from(schema.subscriptions).where(eq(schema.subscriptions.customerId, customerId)).get();
  if (!c || !sub) throw new Error("customer or subscription missing");
  const plan = db.select().from(schema.plans).where(eq(schema.plans.id, sub.planId)).get()!;
  const profile = latestProfile(customerId);
  if (!profile) throw new Error("brand profile missing");
  const weekly = isWeek(month);

  // quota for this period
  let posts = plan.posts, reels = plan.reels;
  const days = weekly ? weekDays(month, new Date()) : [];
  if (weekly) {
    if (!days.length) throw new Error(`${periodLabel(month)} has already ended`);
    posts = weeklyShare(plan.posts, month);
    reels = weeklyShare(plan.reels, month);
    if (days.length < 7) { // the rest of a week that has started
      posts = Math.round((posts * days.length) / 7);
      reels = Math.round((reels * days.length) / 7);
    }
    if (posts + reels === 0) posts = 1;
  }

  let cp = db.select().from(schema.contentPlans).where(and(eq(schema.contentPlans.customerId, customerId), eq(schema.contentPlans.month, month))).get();
  if (!cp) cp = db.insert(schema.contentPlans).values({ customerId, month, status: "generating" }).returning().get();
  else db.update(schema.contentPlans).set({ status: "generating" }).where(eq(schema.contentPlans.id, cp.id)).run();

  const prevTopics = db
    .select({ brief: schema.contentItems.brief })
    .from(schema.contentItems)
    .where(eq(schema.contentItems.customerId, customerId))
    .all()
    .map((r) => JSON.parse(r.brief).topic)
    .slice(-150);

  const assets = assetsForPlanning(customerId);
  const assetLines = assets.map((a) => `- ${a.id} | ${a.kind} | ${a.label} | used ${a.usedCount}x | ${a.description || a.note || "no description yet"}`);
  const trends = trendsFor(month);
  const periodLine = weekly
    ? `WEEK: ${periodLabel(month)} (${month}); post on these days only: ${days.map((d) => fmtDay(new Date(d.getTime() + 6 * 3600e3))).join(", ")}`
    : `MONTH: ${month}`;
  const user = `${businessFacts(c)}\n\n${periodLine}\nPOSTS: ${posts}\nREELS: ${reels}\nPILLARS: ${profile.pillars}` +
    `\nCLIENT PHOTOS AND VIDEOS (id | kind | label | times used | what it shows):\n${assetLines.join("\n") || "none"}` +
    `\nTRENDING NOW (only use what fits this brand):\n${trends || "none supplied"}` +
    `\nPREVIOUS TOPICS (do not repeat):\n${prevTopics.join("\n") || "none"}`;
  step(weekly ? "Choosing topics for the week" : "Choosing topics for the month");
  const { data } = await chatJson<{ items: Array<Record<string, unknown>> }>(sys("month_plan", profile.profileMd), user, { model: process.env.AI_PLAN_MODEL });
  // enforce the exact quota whatever the model returned
  const raw = data.items || [];
  const reelPool = raw.filter((i) => i.type === "reel");
  const postPool = raw.filter((i) => i.type !== "reel");
  while (reelPool.length < reels && postPool.length > posts) reelPool.push({ ...postPool.pop()!, type: "reel" });
  while (postPool.length < posts && reelPool.length > reels) postPool.push({ ...reelPool.pop()!, type: "post" });
  const items = [...postPool.slice(0, posts), ...reelPool.slice(0, reels)];
  const times = JSON.parse(c.postingTimes || '["10:00","18:30"]') as string[];
  const slots = weekly ? slotsForWeek(days, items.length, times) : slotsForMonth(month, items.length, times, new Date());
  // spread reels evenly through the period
  const reelItems = items.filter((i) => i.type === "reel");
  const postItems = items.filter((i) => i.type !== "reel");
  const ordered: Array<Record<string, unknown>> = [];
  const every = Math.max(1, Math.floor(items.length / Math.max(1, reelItems.length)));
  for (let i = 0, r = 0, p = 0; i < items.length; i++) {
    if (r < reelItems.length && (i % every === every - 1 || p >= postItems.length)) ordered.push(reelItems[r++]);
    else ordered.push(postItems[p++]);
  }
  ordered.forEach((it, i) => {
    // keep only real asset ids of this client; give the writer what each one shows
    const ids = (Array.isArray(it.asset_ids) ? it.asset_ids : it.asset_id ? [it.asset_id] : []).map((x) => assetById(customerId, x)).filter((a): a is NonNullable<typeof a> => !!a);
    const media = (it.type === "reel" ? ids.slice(0, 4) : ids.filter((a) => a.kind === "image").slice(0, 1))
      .map((a) => ({ id: a.id, kind: a.kind, shows: a.description || a.note || a.label }));
    media.forEach((m) => markAssetUsed(m.id));
    const brief = { ...it, asset_id: undefined, asset_ids: undefined, client_media: media.length ? media : undefined };
    const row = db
      .insert(schema.contentItems)
      .values({ customerId, planId: cp!.id, type: it.type === "reel" ? "reel" : "post", slotAt: slots[i], pillar: String(it.pillar || "General"), brief: JSON.stringify(brief) })
      .returning()
      .get();
    enqueue("generate_item", { itemId: row.id }, { customerId, runAt: new Date(Date.now() + i * 2000) });
  });
  db.update(schema.contentPlans).set({ status: "review" }).where(eq(schema.contentPlans.id, cp.id)).run();
}

// ---------------------------------------------------------------- items
function checks(type: string, p: Record<string, unknown>) {
  const issues: string[] = [];
  const wc = (s: unknown) => String(s || "").trim().split(/\s+/).filter(Boolean).length;
  const firstLine = (s: unknown) => String(s || "").split("\n")[0];
  if (firstLine(p.instagram_caption).length > 125) issues.push("Instagram first line over 125 characters");
  if (firstLine(p.facebook_post).length > 80) issues.push("Facebook first line over 80 characters");
  const igTags = (String(p.instagram_caption || "").match(/#\w+/g) || []).length;
  if (igTags < 3 || igTags > 5) issues.push(`Instagram has ${igTags} hashtags, needs 3-5`);
  if (type === "post" && (wc(p.on_image_text) < 2 || wc(p.on_image_text) > 8)) issues.push("on_image_text must be 3-8 words");
  if (type === "reel" && (wc(p.vo_script) < 72 || wc(p.vo_script) > 88)) issues.push(`vo_script has ${wc(p.vo_script)} words; it must be 75-85 spoken words (numbers written as words) so the reel runs about 30 seconds`);
  if (type === "reel") {
    const sc = (p.scenes as Array<Record<string, unknown>>) || [];
    if (sc.length !== 4) issues.push("reel needs exactly 4 scenes");
    if (sc.some((x) => wc(x.motion) < 12)) issues.push("every scene needs a specific motion direction (action, camera move, atmosphere, end frame)");
  }
  const all = [p.instagram_caption, p.facebook_post, p.vo_script].join(" ");
  if (/guarantee|100%|\bdelve\b|game-?changer|unlock|elevate|seamless/i.test(all)) issues.push("remove guarantee or AI-tell wording");
  if (/https?:\/\//i.test(all)) issues.push("remove links (none were supplied)");
  return issues;
}

async function brandLogo(customerId: string) {
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, customerId)).get();
  return c?.logoPath && fs.existsSync(absPath(c.logoPath)) ? absPath(c.logoPath) : null;
}

/**
 * Stamps the client's logo bottom-right. Many uploaded logos are JPGs or PNGs with a solid white (or light)
 * background, which used to show up as a white box: the flat background is removed, empty edges are trimmed,
 * and the logo gets a soft backing only when it would otherwise disappear into the photo.
 */
export async function withLogo(png: Buffer, logoFile: string | null) {
  if (!logoFile) return png;
  try {
    const img = sharp(png);
    const meta = await img.metadata();
    const W = meta.width || 1080, H = meta.height || 1350;
    const logo = await cleanLogo(logoFile);
    if (!logo) return png;
    const box = Math.round(W * 0.13);
    const fitted = await sharp(logo.png).resize({ width: box, height: box, fit: "inside", withoutEnlargement: false }).png().toBuffer();
    const fm = await sharp(fitted).metadata();
    const lw = fm.width || box, lh = fm.height || box;
    const pad = Math.round(W * 0.035);
    const left = W - lw - pad, top = H - lh - pad;
    // how bright is the photo where the logo goes?
    const corner = await sharp(png).extract({ left: Math.max(0, left), top: Math.max(0, top), width: Math.min(lw, W - Math.max(0, left)), height: Math.min(lh, H - Math.max(0, top)) }).stats();
    const bg = (corner.channels[0].mean + corner.channels[1].mean + corner.channels[2].mean) / 3;
    const layers: import("sharp").OverlayOptions[] = [];
    // share of the logo that would blend into the photo here (e.g. dark lettering on a dark photo)
    const blend = logo.lums.length ? logo.lums.filter((l) => Math.abs(l - bg) < 60).length / logo.lums.length : 0;
    if (Math.abs(bg - logo.brightness) < 70 || blend > 0.03) {
      // too little contrast: put a soft rounded backing behind the logo (dark for light logos, light for dark ones)
      const p = Math.round(W * 0.012);
      const fill = logo.brightness > 128 ? "rgba(0,0,0,0.42)" : "rgba(255,255,255,0.82)";
      const r = Math.round(Math.min(lw, lh) * 0.18 + p);
      layers.push({ input: Buffer.from(`<svg width="${lw + 2 * p}" height="${lh + 2 * p}"><rect width="100%" height="100%" rx="${r}" ry="${r}" fill="${fill}"/></svg>`), left: left - p, top: top - p });
    }
    layers.push({ input: fitted, left, top });
    return await img.composite(layers).png().toBuffer();
  } catch (e) {
    console.error("logo stamp skipped:", e instanceof Error ? e.message : e);
    return png;
  }
}

/** Removes a flat light background from a logo, trims empty edges, and reports how bright the logo is. */
async function cleanLogo(file: string): Promise<{ png: Buffer; brightness: number; lums: Uint8Array } | null> {
  const { data, info } = await sharp(file).resize({ width: 600, height: 600, fit: "inside", withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  let opaque = 0;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] > 250) opaque++;
  // no real transparency: treat the colour of the corners (usually white) as background and cut it out
  let keyed: number[] | null = null;
  if (opaque / n > 0.97) {
    const at = (x: number, y: number) => { const i = (y * info.width + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
    const cs = [at(0, 0), at(info.width - 1, 0), at(0, info.height - 1), at(info.width - 1, info.height - 1)];
    const bgc = [0, 1, 2].map((c) => cs.reduce((a, p) => a + p[c], 0) / 4);
    const flat = cs.every((p) => p.every((v, c) => Math.abs(v - bgc[c]) < 18));
    if (flat) {
      keyed = bgc;
      for (let i = 0; i < n; i++) {
        const d = Math.max(Math.abs(data[i * 4] - bgc[0]), Math.abs(data[i * 4 + 1] - bgc[1]), Math.abs(data[i * 4 + 2] - bgc[2]));
        if (d < 28) data[i * 4 + 3] = 0;
        else if (d < 60) data[i * 4 + 3] = Math.min(data[i * 4 + 3], Math.round(((d - 28) / 32) * 255)); // soft edge
      }
    }
  }
  // what's left: is there a logo at all, and how bright is it?
  let vis = 0, sum = 0;
  const lums: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3];
    if (a > 40) { vis++; const l = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114; sum += l;
      // ignore the leftover halo of the removed background when judging contrast
      const halo = keyed && Math.max(Math.abs(data[i * 4] - keyed[0]), Math.abs(data[i * 4 + 1] - keyed[1]), Math.abs(data[i * 4 + 2] - keyed[2])) < 110;
      if (a > 200 && !halo && i % 7 === 0) lums.push(l); }
  }
  if (vis / n < 0.01) return null; // empty or invisible logo: skip rather than stamp a blank square
  const out = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  const trimmed = await sharp(out).trim({ threshold: 1 }).png().toBuffer().catch(() => out);
  return { png: trimmed, brightness: sum / vis, lums: Uint8Array.from(lums) };
}

/**
 * Makes a new image for a finished post and keeps its caption and copy (admin "Redo post images").
 * Re-stamps the logo for free when the clean original is on disk; otherwise generates a new image.
 */
export async function redoPostImage(itemId: string) {
  const item = db.select().from(schema.contentItems).where(eq(schema.contentItems.id, itemId)).get();
  if (!item || item.type !== "post" || !item.copy) return;
  const copy = JSON.parse(item.copy) as Record<string, unknown>;
  const dir = `${item.customerId}/${item.planId}/${itemId}/v${item.revisionCount}`;
  const { absPath } = await import("./storage");
  const fs = await import("node:fs");
  const rawRel = `${dir}/post-raw.png`;
  let raw: Buffer;
  if (fs.existsSync(absPath(rawRel))) raw = fs.readFileSync(absPath(rawRel));
  else {
    const img = await generateImage(String(copy.image_prompt), "4:5");
    addCost(itemId, img.costUsd);
    raw = img.png;
    saveFile(rawRel, raw);
  }
  const final = await withLogo(raw, await brandLogo(item.customerId));
  const stamp = Date.now(); // new file names so browsers don't show the old cached image
  const rel = saveFile(`${dir}/post-${stamp}.png`, final);
  const jpg = saveFile(`${dir}/post-${stamp}.jpg`, await sharp(final).jpeg({ quality: 90 }).toBuffer());
  db.update(schema.contentItems).set({ mediaPath: jpg, thumbPath: rel, updatedAt: new Date() }).where(eq(schema.contentItems.id, itemId)).run();
}

export async function generateItem(itemId: string, step: StepFn = () => {}, o: { silent?: boolean } = {}) {
  await makeItem(itemId, step);
  const it = db.select({ planId: schema.contentItems.planId, status: schema.contentItems.status }).from(schema.contentItems).where(eq(schema.contentItems.id, itemId)).get();
  if (it?.planId === "ready" && it.status === "awaiting_approval") {
    // trial / managed AI posts: the team reviews them first in Admin → Ready-made content
    db.update(schema.contentItems).set({ status: "ready_draft", updatedAt: new Date() }).where(eq(schema.contentItems.id, itemId)).run();
    return;
  }
  if (o.silent) return; // an admin remake: the team checks it before the client hears about it
  afterItemMade(itemId);
}

/** Tells the customer when their month (or a remade item) is ready to review. */
function afterItemMade(itemId: string) {
  const item = db.select().from(schema.contentItems).where(eq(schema.contentItems.id, itemId)).get();
  if (!item || item.status !== "awaiting_approval") return;
  const plan = db.select().from(schema.contentPlans).where(eq(schema.contentPlans.id, item.planId)).get();
  if (item.revisionCount > 0) {
    notify(item.customerId, { kind: "month_ready", title: "Your change is ready", body: "We remade the post with your note. Have a look and approve it if it’s right.", link: `/app/items/${item.id}`, dedupeKey: `redo:${item.id}:${item.revisionCount}` });
    return;
  }
  const still = db.select({ id: schema.contentItems.id }).from(schema.contentItems)
    .where(and(eq(schema.contentItems.planId, item.planId), inArray(schema.contentItems.status, ["planned", "generating", "changes_requested"]))).all().length;
  if (still > 0) return;
  const ready = db.select({ id: schema.contentItems.id }).from(schema.contentItems)
    .where(and(eq(schema.contentItems.planId, item.planId), eq(schema.contentItems.status, "awaiting_approval"))).all().length;
  const month = plan ? (isWeek(plan.month) ? periodLabel(plan.month).replace(/^Week/, "week") : periodLabel(plan.month)) : "this month";
  const span = plan && isWeek(plan.month) ? "week" : "month";
  notify(item.customerId, {
    kind: "month_ready", email: true, dedupeKey: `month_ready:${item.planId}`, link: plan ? `/app?month=${plan.month}&show=review` : "/app",
    title: span === "week" ? `Your posts for the ${month} are ready to review` : `Your ${month} posts are ready to review`,
    body: `${ready} posts and reels for ${span === "week" ? "the " : ""}${month} are on your proof sheet.\n\nTick the ones you like and leave a note on any you want changed. Nothing goes live until you approve it.`,
    cta: `Review my ${span}`,
  });
}

async function makeItem(itemId: string, step: StepFn = () => {}) {
  const item = db.select().from(schema.contentItems).where(eq(schema.contentItems.id, itemId)).get();
  if (!item) throw new Error("item not found");
  const profile = latestProfile(item.customerId);
  if (!profile) throw new Error("brand profile missing");
  db.update(schema.contentItems).set({ status: "generating", error: null }).where(eq(schema.contentItems.id, itemId)).run();

  const lastChange = db
    .select()
    .from(schema.approvals)
    .where(and(eq(schema.approvals.itemId, itemId), eq(schema.approvals.decision, "changes")))
    .orderBy(desc(schema.approvals.createdAt))
    .get();
  const feedback = item.status === "changes_requested" || lastChange ? lastChange?.comment : null;
  const c = db.select().from(schema.customers).where(eq(schema.customers.id, item.customerId)).get()!;
  const colours = c.brandColors || "[]";
  const prevCopy = item.copy ? `\nPREVIOUS VERSION (the customer asked for changes):\n${item.copy}` : "";
  const fb = feedback ? `\nCUSTOMER FEEDBACK (must be applied): ${feedback}` : "";
  const user = `${businessFacts(c)}\n\nBRIEF:\n${item.brief}\nBRAND COLOURS: ${colours}${prevCopy}${fb}`;

  step(feedback ? "Rewriting with the customer’s note" : "Writing the caption and copy");
  const draft = await chatJson<Record<string, unknown>>(sys(item.type === "reel" ? "reel" : "post", profile.profileMd), user);
  addCost(itemId, draft.costUsd);
  const issues = checks(item.type, draft.data);
  step("Editing and checking the copy");
  const edited = await chatJson<Record<string, unknown>>(
    sys("editor", profile.profileMd),
    `PACKAGE:\n${JSON.stringify(draft.data)}\nAUTOMATIC CHECK FAILURES:\n${issues.join("\n") || "none"}${fb}`,
  );
  addCost(itemId, edited.costUsd);
  const copy = { ...draft.data, ...edited.data };
  // if the editor dropped scene fields (e.g. motion), keep the writer's version of them
  if (Array.isArray(draft.data.scenes)) {
    const ds = draft.data.scenes as Array<Record<string, unknown>>;
    const es = Array.isArray(edited.data.scenes) && (edited.data.scenes as unknown[]).length === ds.length ? (edited.data.scenes as Array<Record<string, unknown>>) : ds;
    copy.scenes = ds.map((d, i) => ({ ...d, ...es[i], motion: es[i]?.motion || d.motion, visual_prompt: es[i]?.visual_prompt || d.visual_prompt }));
  }
  const logo = await brandLogo(item.customerId);
  const dir = `${item.customerId}/${item.planId}/${itemId}/v${item.revisionCount}`;

  const brief = JSON.parse(item.brief) as { client_media?: Array<{ id: string; kind: string }> };
  const media = (brief.client_media || []).map((m) => assetById(item.customerId, m.id));

  if (item.type === "post") {
    const own = media.find((a) => a?.kind === "image");
    let img: { png: Buffer; costUsd: number };
    if (own) {
      // the client's own photo, cropped to 4:5: no AI image needed
      step("Preparing your photo");
      img = { png: await sharp(absPath(own.path)).resize({ width: 1080, height: 1350, fit: "cover", position: sharp.strategy.attention }).png().toBuffer(), costUsd: 0 };
      copy.image_source = `client:${own.id}`;
    } else {
      step("Creating the image");
      img = await generateImage(String(copy.image_prompt), "4:5");
    }
    addCost(itemId, img.costUsd);
    step("Adding the logo");
    saveFile(`${dir}/post-raw.png`, img.png); // the clean image, so the logo can be re-stamped later at no AI cost
    const final = await withLogo(img.png, logo);
    const rel = saveFile(`${dir}/post.png`, final);
    const jpg = saveFile(`${dir}/post.jpg`, await sharp(final).jpeg({ quality: 90 }).toBuffer());
    db.update(schema.contentItems)
      .set({ copy: JSON.stringify(copy), mediaPath: jpg, thumbPath: rel, status: "awaiting_approval" })
      .where(eq(schema.contentItems.id, itemId))
      .run();
    return;
  }

  // reel: 4 scene images + voiceover + Remotion render
  const scenes = (copy.scenes as Array<Record<string, string>>) || [];
  // scene images, then moving clips (Flow runs them one after another on the Flow server)
  // one at a time: Flow runs one job at a time anyway, and each image gets its own wait limit
  const imgs: Awaited<ReturnType<typeof generateImage>>[] = [];
  const engines: string[] = [];
  const clientClip: (string | null)[] = scenes.map(() => null);
  const clientClipSec: (number | null)[] = scenes.map(() => null);
  for (const [i, sc] of scenes.entries()) {
    const own = media[i];
    if (own) {
      // the client's own photo or video for this scene
      step(`Using your ${own.kind === "video" ? "video" : "photo"} for scene ${i + 1}`);
      const still = own.kind === "video" ? path.posix.join(path.posix.dirname(own.path), "frame.jpg") : own.path;
      imgs.push({ png: await sharp(absPath(still)).resize({ width: 1080, height: 1920, fit: "cover", position: sharp.strategy.attention }).png().toBuffer(), costUsd: 0, engine: "client" });
      engines.push(`client:${own.id}`);
      if (own.kind === "video" && own.clipPath) { clientClip[i] = own.clipPath; clientClipSec[i] = own.durationSec || null; }
      continue;
    }
    step(`Creating scene image ${i + 1} of ${scenes.length}`);
    const t0 = Date.now();
    const img = await generateImage(
      `${sc.visual_prompt} A single vertical 9:16 photograph (one frame, not a collage or grid), photorealistic like a real documentary photo, natural light, real Indian setting, clear space at top and bottom, a calm settled moment where nothing is mid-action, any hands resting and natural with five fingers, no screen showing content, absolutely no text, letters or logos.`,
      "1024x1536",
    );
    engines.push(img.engine || "?");
    console.log(`reel ${itemId} scene ${i + 1}: ${img.engine} in ${Math.round((Date.now() - t0) / 1000)}s`);
    imgs.push(img);
  }
  copy.image_engines = engines;
  const scenePaths = imgs.map((img, i) => { addCost(itemId, img.costUsd); return saveFile(`${dir}/scene${i + 1}.png`, img.png); });
  const clipPaths: (string | null)[] = [...clientClip];
  step("Recording the voiceover");
  const script = String(copy.vo_script || "");
  let tts = await textToSpeech(script);
  const secs = (t: typeof tts) => t.alignment.character_end_times_seconds.at(-1) || 0;
  if (secs(tts) < 15) {
    console.error(`reel ${itemId}: voiceover only ${secs(tts).toFixed(1)}s for ${script.split(/\s+/).length} words, retrying`);
    tts = await textToSpeech(script);
  }
  console.log(`reel ${itemId}: voiceover ${secs(tts).toFixed(1)}s, ${script.split(/\s+/).length} words`);
  if (secs(tts) < 15) throw new Error(`Voiceover came out ${secs(tts).toFixed(1)} seconds (script ${script.split(/\s+/).length} words); a reel needs about 30 seconds`);
  addCost(itemId, tts.costUsd);
  const voice = saveFile(`${dir}/voice.mp3`, tts.mp3);
  if (videoFor(item.customerId)) {
    const waited: number[] = scenePaths.map(() => 0);
    const done: boolean[] = scenePaths.map(() => false);
    const report = () => step(`Filming ${scenePaths.length} scenes in Google Flow (${done.filter(Boolean).length} done, ${Math.max(...waited)}s)`);
    report();
    await Promise.all(scenePaths.map(async (sp, i) => {
      if (media[i]) { done[i] = true; return; } // the client's own photo or video: no AI clip
      try {
        const v = await flowVideo(absPath(sp), motionPrompt(String(scenes[i].visual_prompt || ""), String(scenes[i].motion || "")), {
          onWait: (sec) => { waited[i] = sec; report(); },
        });
        addCost(itemId, v.costUsd);
        clipPaths[i] = saveFile(`${dir}/scene${i + 1}.mp4`, v.mp4);
      } catch (e) {
        console.error(`flow scene ${i + 1} for ${itemId}:`, e instanceof Error ? e.message : e);
        copy.veo_errors = [...((copy.veo_errors as string[]) || []), `scene ${i + 1}: ${String(e).slice(0, 200)}`];
      } finally { done[i] = true; report(); }
    }));
  }
  const thumb = scenePaths[0];
  let mp4: string | null = null;
  try {
    step("Rendering the video");
    mp4 = await renderReel({ dir, scenePaths, clipPaths, clipSecs: clientClipSec, voice, alignment: tts.alignment, scenes, cover: String(copy.cover_text || ""), brand: c, logo });
  } catch (e) {
    copy.render_error = String(e).slice(0, 400);
  }
  db.update(schema.contentItems)
    .set({ copy: JSON.stringify(copy), mediaPath: mp4 || thumb, thumbPath: thumb, status: mp4 ? "awaiting_approval" : "failed", error: mp4 ? null : "Video render failed" })
    .where(eq(schema.contentItems.id, itemId))
    .run();
}

// ---------------------------------------------------------------- reel render (Remotion)
function wordsFromAlignment(a: Alignment) {
  const words: { text: string; start: number; end: number }[] = [];
  let cur: { text: string; start: number; end: number } | null = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (cur) words.push(cur);
      cur = null;
      return;
    }
    if (!cur) cur = { text: "", start: a.character_start_times_seconds[i], end: a.character_end_times_seconds[i] };
    cur.text += ch;
    cur.end = a.character_end_times_seconds[i];
  });
  if (cur) words.push(cur);
  return words;
}

/** Real clips are never slowed below this, or the motion starts to look like slow-motion AI footage. */
const MIN_PLAYBACK = 0.9;
const MAX_CLIP = 8;

/**
 * When each scene starts (from the voiceover's word timings), evened out so no scene outlasts an 8-second
 * clip played at near-normal speed, plus the shortest Veo length (4, 6 or 8 s) that covers each scene.
 */
export function sceneTiming(scenes: Array<Record<string, string>>, alignment: Alignment) {
  const words = wordsFromAlignment(alignment);
  const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
  const nw = words.map((w) => norm(w.text));
  const end = words.length ? words[words.length - 1].end : 25;
  let ptr = 0;
  const starts = scenes.map((s, i) => {
    const key = String(s.spoken || "").split(/\s+/).map(norm).filter(Boolean).slice(0, 2);
    let at = -1;
    for (let k = ptr; k < nw.length && key.length; k++) if (nw[k] === key[0] && (key.length < 2 || nw[k + 1] === key[1])) { at = k; break; }
    if (at < 0) at = Math.min(nw.length - 1, Math.round((i * nw.length) / scenes.length));
    ptr = at + 1;
    return i === 0 ? 0 : words[at]?.start ?? i * 6;
  });
  // even out: a scene longer than the longest clip can cover gives time to its neighbours
  const maxLen = MAX_CLIP / MIN_PLAYBACK;
  const n = starts.length;
  if (n && end <= n * maxLen) {
    for (let pass = 0; pass < 4; pass++) {
      for (let i = n - 1; i >= 1; i--) { const to = i === n - 1 ? end : starts[i + 1]; if (to - starts[i] > maxLen) starts[i] = to - maxLen; }
      for (let i = 1; i < n; i++) if (starts[i] - starts[i - 1] > maxLen) starts[i] = starts[i - 1] + maxLen;
    }
  }
  const lens = starts.map((s, i) => (i < n - 1 ? starts[i + 1] : end) - s);
  const clipSec = lens.map((l) => [4, 6, 8].find((c) => c >= l * MIN_PLAYBACK) ?? MAX_CLIP);
  return { starts, clipSec, end };
}

async function renderReel(o: {
  dir: string; scenePaths: string[]; clipPaths?: (string | null)[]; clipSecs?: (number | null)[]; voice: string; alignment: Alignment; scenes: Array<Record<string, string>>;
  cover: string; brand: typeof schema.customers.$inferSelect; logo: string | null;
}) {
  const videoDir = process.env.VIDEO_DIR || path.resolve(process.cwd(), "../video");
  const words = wordsFromAlignment(o.alignment);
  const t = sceneTiming(o.scenes, o.alignment);
  const sceneLen = (i: number) => (i < o.scenes.length - 1 ? t.starts[i + 1] : t.end) - t.starts[i];
  // a client video shorter than its scene would end early: show its still frame instead
  const clipOk = o.scenes.map((_, i) => !!o.clipPaths?.[i] && (o.clipSecs?.[i] == null || (o.clipSecs[i] as number) >= sceneLen(i) * MIN_PLAYBACK));
  const beats = o.scenes.map((s, i) => ({
    startSec: t.starts[i], text: String(s.on_screen_text || ""), image: `job/scene${i + 1}.png`,
    video: clipOk[i] ? `job/scene${i + 1}.mp4` : null, clipSec: o.clipSecs?.[i] ?? t.clipSec[i],
  }));
  // stage assets into the Remotion public folder
  const jobPublic = path.join(videoDir, "public", "job");
  fs.rmSync(jobPublic, { recursive: true, force: true });
  fs.mkdirSync(jobPublic, { recursive: true });
  o.scenePaths.forEach((p, i) => fs.copyFileSync(absPath(p), path.join(jobPublic, `scene${i + 1}.png`)));
  o.clipPaths?.forEach((p, i) => { if (p && clipOk[i]) fs.copyFileSync(absPath(p), path.join(jobPublic, `scene${i + 1}.mp4`)); });
  fs.copyFileSync(absPath(o.voice), path.join(jobPublic, "voice.mp3"));
  if (o.logo) fs.copyFileSync(o.logo, path.join(jobPublic, "logo.png"));
  const colours = JSON.parse(o.brand.brandColors || "[]") as string[];
  // studio options: colour grade from the client's content style, optional music bed from REEL_MUSIC_DIR
  const details = JSON.parse(o.brand.details || "{}") as Record<string, unknown>;
  const style = String(details.style || "");
  const look = ({ lively: "bold", bold: "bold", warm: "warm", premium: "cool" } as Record<string, string>)[style] || "clean";
  const music = pickMusic(o.dir);
  if (music) fs.copyFileSync(music, path.join(jobPublic, `music${path.extname(music)}`));
  const props = {
    audio: "job/voice.mp3",
    durationSec: words.length ? words[words.length - 1].end : 25,
    beats,
    captions: words.map((w, i) => ({ text: (i ? " " : "") + w.text, startMs: Math.round(w.start * 1000), endMs: Math.round(w.end * 1000), timestampMs: null, confidence: null })),
    businessName: o.brand.businessName,
    cover: o.cover,
    accent: colours[0] || "#1F8A65",
    logo: o.logo ? "job/logo.png" : null,
    look,
    music: music ? `job/music${path.extname(music)}` : null,
    editStyle: pickEditStyle(String(details.reelStyle || process.env.REEL_EDIT_STYLE || "studio"), o.dir),
  };
  const propsFile = path.join(jobPublic, "props.json");
  fs.writeFileSync(propsFile, JSON.stringify(props));
  const outRel = `${o.dir}/reel.mp4`;
  const outAbs = path.join(STORAGE_ROOT, outRel);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  const args = ["remotion", "render", "ReelShort", outAbs, `--props=${propsFile}`, "--codec=h264", "--crf=20", "--x264-preset=veryfast"];
  if (process.env.REMOTION_BROWSER) args.push(`--browser-executable=${process.env.REMOTION_BROWSER}`);
  await run("npx", args, { cwd: videoDir, timeout: 15 * 60_000, maxBuffer: 20 * 1024 * 1024, shell: process.platform === "win32" });
  await levelLoudness(outAbs);
  return outRel;
}

/** Reel edit style (video/src/edit-styles): a client's details.reelStyle, else REEL_EDIT_STYLE, else "studio". "mix" picks one per reel. */
const EDIT_STYLES = ["studio", "mono", "punch", "kinetic", "editorial", "collage"];
function pickEditStyle(wanted: string, seed: string): string {
  if (wanted === "mix") {
    let h = 0;
    for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return EDIT_STYLES[1 + (h % (EDIT_STYLES.length - 1))];
  }
  return EDIT_STYLES.includes(wanted) ? wanted : "studio";
}

/** A music bed from REEL_MUSIC_DIR (mp3/m4a/wav), chosen by a stable hash of the item folder so a re-render keeps its track. */
function pickMusic(seed: string): string | null {
  const dir = process.env.REEL_MUSIC_DIR;
  if (!dir || !fs.existsSync(dir)) return null;
  const tracks = fs.readdirSync(dir).filter((f) => /\.(mp3|m4a|wav)$/i.test(f)).sort();
  if (!tracks.length) return null;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return path.join(dir, tracks[h % tracks.length]);
}

/** Bring the reel to Instagram's loudness (-14 LUFS, peaks under -1.5 dBTP); the picture is copied untouched. Best effort. */
async function levelLoudness(file: string) {
  const tmp = file.replace(/\.mp4$/, ".lvl.mp4");
  try {
    await run("ffmpeg", ["-v", "error", "-y", "-i", file, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp], { timeout: 5 * 60_000 });
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    console.warn("loudness levelling skipped:", (e as Error).message);
  }
}

// ---------------------------------------------------------------- publishing
export async function publishDue() {
  const due = db
    .select()
    .from(schema.contentItems)
    .where(and(inArray(schema.contentItems.status, ["approved", "scheduled"]), lte(schema.contentItems.slotAt, new Date())))
    .orderBy(asc(schema.contentItems.slotAt))
    .limit(20)
    .all();
  const blocked = new Set<string>();
  for (const item of due) {
    if (blocked.has(item.customerId)) continue;
    const conn = db.select().from(schema.metaConnections).where(eq(schema.metaConnections.customerId, item.customerId)).get();
    if (!conn || conn.status !== "connected") {
      // keep it scheduled; it posts as soon as the customer (re)connects
      const msg = conn ? "Waiting: the Facebook/Instagram connection needs renewing" : "Waiting: Facebook and Instagram are not connected yet";
      if (item.error !== msg) db.update(schema.contentItems).set({ error: msg }).where(eq(schema.contentItems.id, item.id)).run();
      blocked.add(item.customerId);
      continue;
    }
    const copy = JSON.parse(item.copy || "{}");
    const platforms = platformsFor(conn);
    let waiting = false;
    for (const platform of platforms) {
      const prior = db.select().from(schema.publishJobs).where(and(eq(schema.publishJobs.itemId, item.id), eq(schema.publishJobs.platform, platform), eq(schema.publishJobs.status, "published"))).get();
      if (prior) continue;
      // Facebook post already handed to Meta's scheduler: confirm Meta published it instead of posting twice
      const onMeta = platform === "facebook"
        ? db.select().from(schema.publishJobs).where(and(eq(schema.publishJobs.itemId, item.id), eq(schema.publishJobs.platform, "facebook"), eq(schema.publishJobs.status, "meta_scheduled"))).get()
        : undefined;
      if (onMeta?.remoteId) {
        try {
          if (onMeta.scheduledAt.getTime() === item.slotAt.getTime()) {
            const live = await facebookPostIsPublished(conn, onMeta.remoteId).catch((e) => { console.error(`checking ${onMeta.remoteId}:`, e instanceof Error ? e.message : e); return null; });
            if (live) {
              db.update(schema.publishJobs).set({ status: "fired" }).where(eq(schema.publishJobs.id, onMeta.id)).run();
              db.insert(schema.publishJobs).values({ itemId: item.id, platform, scheduledAt: item.slotAt, status: "published", remoteId: onMeta.remoteId }).run();
              continue;
            }
            // Meta publishes on its own clock; give it a few minutes before taking over
            if (Date.now() - item.slotAt.getTime() < 10 * 60_000) { waiting = true; continue; }
            if (live === null) {
              // can't tell whether Meta posted it: never delete or post again (that risks a double post)
              db.update(schema.publishJobs).set({ status: "fired" }).where(eq(schema.publishJobs.id, onMeta.id)).run();
              db.insert(schema.publishJobs).values({ itemId: item.id, platform, scheduledAt: item.slotAt, status: "published", remoteId: onMeta.remoteId, error: "Scheduled on Meta; couldn’t confirm it went out" }).run();
              continue;
            }
          }
          // time changed (Post now) or Meta didn't publish: take it off Meta's schedule and post directly
          await deleteFacebookPost(conn, onMeta.remoteId);
          db.update(schema.publishJobs).set({ status: "cancelled" }).where(eq(schema.publishJobs.id, onMeta.id)).run();
        } catch (e) {
          const err = e instanceof MetaError ? e : new MetaError(String(e));
          console.error(`facebook scheduled post ${onMeta.remoteId}:`, err.message);
          db.insert(schema.publishJobs).values({ itemId: item.id, platform, scheduledAt: item.slotAt, status: "failed", error: `Couldn’t check the post scheduled on Facebook: ${err.message}`.slice(0, 500) }).run();
          continue;
        }
      }
      try {
        const remoteId = await publishToMeta(conn, item, copy, platform);
        db.insert(schema.publishJobs).values({ itemId: item.id, platform, scheduledAt: item.slotAt, status: "published", remoteId }).run();
      } catch (e) {
        const err = e instanceof MetaError ? e : new MetaError(String(e));
        db.insert(schema.publishJobs).values({ itemId: item.id, platform, scheduledAt: item.slotAt, status: "failed", error: err.message.slice(0, 500) }).run();
        if (err.needsReconnect) {
          db.update(schema.metaConnections).set({ status: "needs_reconnect", lastError: err.message.slice(0, 300), lastCheckedAt: new Date() }).where(eq(schema.metaConnections.id, conn.id)).run();
          connectionBroken(conn.customerId, conn.id, err.message);
          blocked.add(item.customerId);
          break;
        }
      }
    }
    if (blocked.has(item.customerId) || waiting) continue;
    const results = db.select().from(schema.publishJobs).where(eq(schema.publishJobs.itemId, item.id)).all();
    const ok = platforms.every((p) => results.some((r) => r.platform === p && r.status === "published"));
    const lastErr = results.filter((r) => r.status === "failed").at(-1)?.error;
    db.update(schema.contentItems)
      .set({ status: ok ? "published" : "failed", error: ok ? null : `Posting failed: ${lastErr ?? "unknown error"}` })
      .where(eq(schema.contentItems.id, item.id)).run();
    if (!ok) notify(item.customerId, {
      kind: "post_failed", email: true, dedupeKey: `post_failed:${item.id}`, link: `/app/items/${item.id}`,
      title: "A scheduled post couldn’t go out",
      body: `Meta rejected one of today’s posts: ${lastErr ?? "unknown error"}.\n\nOpen it to see the details. You can ask us to remake it.`, cta: "See the post",
    });
  }
}

/**
 * Keeps Meta's own scheduler in step with BrandMint: approved image posts within Meta's window are
 * scheduled on the Facebook Page (visible in Meta Business Suite → Scheduled); posts that were pulled
 * back, remade or moved are taken off it. Instagram has no scheduling API, so the worker posts those.
 */
export async function syncFacebookSchedule() {
  const now = Date.now();
  const conns = new Map<string, typeof schema.metaConnections.$inferSelect | undefined>();
  const connFor = (customerId: string) => {
    if (!conns.has(customerId)) conns.set(customerId, db.select().from(schema.metaConnections).where(eq(schema.metaConnections.customerId, customerId)).get());
    return conns.get(customerId);
  };

  // 1. take stale posts off Meta's schedule
  const onMeta = db.select({ pj: schema.publishJobs, item: schema.contentItems })
    .from(schema.publishJobs).innerJoin(schema.contentItems, eq(schema.publishJobs.itemId, schema.contentItems.id))
    .where(eq(schema.publishJobs.status, "meta_scheduled")).all();
  for (const { pj, item } of onMeta) {
    // first-version entries (bare photo ids) are replaced with proper scheduled Page posts
    const stillWanted = ["approved", "scheduled"].includes(item.status) && item.slotAt.getTime() === pj.scheduledAt.getTime() && isPagePostId(pj.remoteId);
    if (stillWanted || pj.scheduledAt.getTime() <= now + 60_000 || !pj.remoteId) continue; // due ones are handled by publishDue
    const conn = connFor(item.customerId);
    if (!conn || conn.status !== "connected") continue;
    try {
      await deleteFacebookPost(conn, pj.remoteId);
      db.update(schema.publishJobs).set({ status: "cancelled" }).where(eq(schema.publishJobs.id, pj.id)).run();
      console.log(`removed ${pj.remoteId} from Facebook schedule (item ${item.id})`);
    } catch (e) {
      console.error(`couldn't remove ${pj.remoteId} from Facebook schedule:`, e instanceof Error ? e.message : e);
    }
  }

  // 2. schedule approved posts that aren't on Meta yet
  const upcoming = db.select().from(schema.contentItems)
    .where(and(inArray(schema.contentItems.status, ["approved", "scheduled"]), eq(schema.contentItems.type, "post")))
    .orderBy(asc(schema.contentItems.slotAt)).all()
    .filter((it) => it.slotAt.getTime() >= now + FB_SCHEDULE_MIN_MS && it.slotAt.getTime() <= now + FB_SCHEDULE_MAX_MS);
  let made = 0;
  for (const item of upcoming) {
    if (made >= 10) break; // a few per pass keeps us well inside Meta's rate limits
    const conn = connFor(item.customerId);
    if (!conn || !canScheduleOnFacebook(conn, item)) continue;
    const jobs = db.select().from(schema.publishJobs).where(and(eq(schema.publishJobs.itemId, item.id), eq(schema.publishJobs.platform, "facebook"))).all();
    if (jobs.some((j) => j.status === "meta_scheduled" || j.status === "published")) continue;
    if (jobs.some((j) => j.status === "schedule_failed" && now - j.createdAt.getTime() < 6 * 3600e3)) continue;
    try {
      const remoteId = await scheduleFacebookPost(conn, item, JSON.parse(item.copy || "{}"));
      db.insert(schema.publishJobs).values({ itemId: item.id, platform: "facebook", scheduledAt: item.slotAt, status: "meta_scheduled", remoteId }).run();
      console.log(`scheduled item ${item.id} on Facebook for ${item.slotAt.toISOString()} (${remoteId})`);
    } catch (e) {
      const err = e instanceof MetaError ? e : new MetaError(String(e));
      console.error(`couldn't schedule item ${item.id} on Facebook:`, err.message);
      // the worker still posts it at the slot time; we retry scheduling on Meta in 6 hours
      db.insert(schema.publishJobs).values({ itemId: item.id, platform: "facebook", scheduledAt: item.slotAt, status: "schedule_failed", error: err.message.slice(0, 500) }).run();
      if (err.needsReconnect) break;
    }
    made++;
  }
}

/** Checks live connections twice a day and refreshes Instagram-login tokens before they expire. */
export async function syncConnections() {
  const conns = db.select().from(schema.metaConnections).where(and(eq(schema.metaConnections.mode, "live"), eq(schema.metaConnections.status, "connected"))).all();
  for (const c of conns) {
    try {
      if (c.kind === "instagram" && c.tokenExpiresAt && c.tokenExpiresAt.getTime() - Date.now() < 15 * 86400e3) {
        const r = await refreshInstagramToken(openSecret(c.pageToken)!);
        db.update(schema.metaConnections).set({ pageToken: seal(r.token), tokenExpiresAt: r.expiresAt }).where(eq(schema.metaConnections.id, c.id)).run();
      }
      if (c.lastCheckedAt && Date.now() - c.lastCheckedAt.getTime() < 12 * 3600e3) continue;
      const info = await checkConnection(c);
      db.update(schema.metaConnections)
        .set({ lastCheckedAt: new Date(), lastError: null, pageName: info.pageName ?? c.pageName, igUsername: info.igUsername ?? c.igUsername, ...("igUserId" in info && info.igUserId ? { igUserId: info.igUserId } : {}) })
        .where(eq(schema.metaConnections.id, c.id)).run();
    } catch (e) {
      const err = e instanceof MetaError ? e : new MetaError(String(e));
      db.update(schema.metaConnections)
        .set({ lastCheckedAt: new Date(), lastError: err.message.slice(0, 300), ...(err.needsReconnect ? { status: "needs_reconnect" } : {}) })
        .where(eq(schema.metaConnections.id, c.id)).run();
      if (err.needsReconnect) connectionBroken(c.customerId, c.id, err.message);
    }
  }
}

function connectionBroken(customerId: string, connId: string, reason: string) {
  notify(customerId, {
    kind: "connection_broken", email: true, dedupeKey: `conn_broken:${connId}:${new Date().toISOString().slice(0, 10)}`, link: "/app/settings",
    title: "Reconnect Facebook and Instagram",
    body: `Meta stopped accepting our access to your accounts (${reason}). This usually happens after a password change or when a permission is removed.\n\nYour approved posts are safe and waiting. Reconnect and they go out on schedule.`,
    cta: "Reconnect now",
  });
}
