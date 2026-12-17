/**
 * Client photos and videos ("brand assets"): uploaded at onboarding or from Brand → Photos & videos.
 * Images are stored as JPEG; videos get a 1080x1920 silent H.264 copy for reels plus a preview frame.
 * An AI vision pass describes each file so the planner can pick real photos before making AI images.
 */
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { absPath, mediaUrl, saveFile, STORAGE_ROOT } from "./storage";
import { enqueue } from "./jobs";
import { visionJson } from "./ai";

const run = promisify(execFile);

export const ASSET_LIMITS = { image: 30, video: 10, imageBytes: 15 * 1024 * 1024, videoBytes: 300 * 1024 * 1024 };
export const ASSET_LABELS: [string, string][] = [
  ["product", "Product"], ["place", "Shop or place"], ["people", "Team or people"], ["work", "Work in progress"],
  ["customer", "Happy customer"], ["offer", "Offer or menu"], ["other", "Other"],
];
const LABELS = new Set(ASSET_LABELS.map(([v]) => v));
const IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif|avif)$/i;
const VIDEO_EXT = /\.(mp4|mov|m4v|webm|3gp)$/i;

export type Asset = typeof schema.brandAssets.$inferSelect;

export function assetKind(name: string): "image" | "video" | null {
  return IMAGE_EXT.test(name) ? "image" : VIDEO_EXT.test(name) ? "video" : null;
}

export function listAssets(customerId: string) {
  return db.select().from(schema.brandAssets).where(eq(schema.brandAssets.customerId, customerId)).orderBy(desc(schema.brandAssets.createdAt)).all();
}

export function assetCounts(customerId: string) {
  const all = listAssets(customerId);
  return { image: all.filter((a) => a.kind === "image").length, video: all.filter((a) => a.kind === "video").length };
}

/** Store one uploaded file (already on disk at `tmpFile`). Returns the new asset, or an error for the client. */
export async function addAsset(customerId: string, tmpFile: string, o: { name: string; label?: string; note?: string }): Promise<{ asset?: Asset; error?: string }> {
  const kind = assetKind(o.name);
  if (!kind) return { error: "Only photos (JPG, PNG, WEBP, HEIC) and videos (MP4, MOV) can be added." };
  const size = fs.statSync(tmpFile).size;
  if (kind === "image" && size > ASSET_LIMITS.imageBytes) return { error: "That photo is over 15 MB." };
  if (kind === "video" && size > ASSET_LIMITS.videoBytes) return { error: "That video is over 300 MB. Trim it to the best 15 seconds." };
  const counts = assetCounts(customerId);
  if (counts[kind] >= ASSET_LIMITS[kind]) return { error: `You can keep up to ${ASSET_LIMITS[kind]} ${kind === "image" ? "photos" : "videos"}. Remove one first.` };
  const label = LABELS.has(o.label || "") ? o.label! : "other";
  const note = (o.note || "").trim().slice(0, 300) || null;
  const id = crypto.randomUUID();
  const dir = `${customerId}/assets/${id}`;

  if (kind === "image") {
    let jpg: Buffer, thumb: Buffer;
    try {
      const img = sharp(tmpFile, { failOn: "none" }).rotate(); // apply phone orientation
      jpg = await img.clone().resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
      thumb = await sharp(jpg).resize({ width: 480, height: 480, fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    } catch {
      return { error: "We couldn’t read that photo. Try a JPG or PNG." };
    }
    const asset = db.insert(schema.brandAssets).values({
      id, customerId, kind, path: saveFile(`${dir}/photo.jpg`, jpg), thumbPath: saveFile(`${dir}/thumb.jpg`, thumb),
      originalName: o.name.slice(0, 200), label, note, status: "ready",
    }).returning().get();
    enqueue("describe_asset", { assetId: id }, { customerId });
    return { asset };
  }

  const ext = path.extname(o.name).toLowerCase() || ".mp4";
  const rel = `${dir}/original${ext}`;
  fs.mkdirSync(path.dirname(absPath(rel)), { recursive: true });
  fs.copyFileSync(tmpFile, absPath(rel));
  const asset = db.insert(schema.brandAssets).values({ id, customerId, kind, path: rel, originalName: o.name.slice(0, 200), label, note, status: "new" }).returning().get();
  enqueue("prepare_asset", { assetId: id }, { customerId }); // no AI: converts the video, then queues the description
  return { asset };
}

// readyCopy imports the engine, which imports this file: load it lazily to keep the import graph acyclic
const ff = async () => (await import("./readyCopy")).ffmpegPath();
const ffEnv = async () => ({ ...process.env, LD_LIBRARY_PATH: path.dirname(await ff()) });

async function videoDuration(file: string) {
  const { stderr } = await run(await ff(), ["-hide_banner", "-i", file], { env: await ffEnv() }).catch((e) => e as { stderr: string });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr || "");
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

/** Video: a 1080x1920 silent H.264 copy (first 15 s) for reels, and a preview frame. No AI. */
export async function prepareAsset(assetId: string) {
  const a = db.select().from(schema.brandAssets).where(eq(schema.brandAssets.id, assetId)).get();
  if (!a || a.kind !== "video") return;
  const src = absPath(a.path);
  const dir = path.posix.dirname(a.path);
  try {
    const dur = await videoDuration(src);
    const clip = `${dir}/clip.mp4`;
    await run(await ff(), [
      "-v", "error", "-y", "-i", src, "-t", "15", "-an",
      // filters kept to scale + crop: Remotion's bundled ffmpeg has only a small filter set
      "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920", "-r", "30", "-pix_fmt", "yuv420p",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-movflags", "+faststart", absPath(clip),
    ], { env: await ffEnv(), timeout: 10 * 60_000 });
    const frame = `${dir}/frame.jpg`;
    await run(await ff(), ["-v", "error", "-y", "-ss", String(Math.min(1, dur / 3)), "-i", absPath(clip), "-frames:v", "1", "-q:v", "3", absPath(frame)], { env: await ffEnv(), timeout: 60_000 });
    const thumb = saveFile(`${dir}/thumb.jpg`, await sharp(absPath(frame)).resize({ width: 480, height: 480, fit: "cover" }).jpeg({ quality: 80 }).toBuffer());
    db.update(schema.brandAssets).set({ clipPath: clip, thumbPath: thumb, durationSec: Math.min(15, dur || 15), status: "ready", error: null }).where(eq(schema.brandAssets.id, assetId)).run();
    enqueue("describe_asset", { assetId }, { customerId: a.customerId });
  } catch (e) {
    db.update(schema.brandAssets).set({ status: "failed", error: "We couldn’t read that video. Try an MP4 from your phone." }).where(eq(schema.brandAssets.id, assetId)).run();
    throw e;
  }
}

const DESCRIBE = `You look at a small business's own photo or video (frames) and describe it for a content planner.
Return ONLY JSON: {"description": "1-2 plain sentences: what is visible (products, people, place, action), the setting and light", "tags": ["3-6 short tags"], "good_for": "post|reel|both", "quality": "good|ok|poor"}.
Be literal and specific. Never guess names, prices or claims that are not visible. "poor" = blurred, dark, tiny, or a screenshot.`;

/** AI vision notes for one asset (spends a little OpenAI credit, so it waits while generation is paused). */
export async function describeAsset(assetId: string) {
  const a = db.select().from(schema.brandAssets).where(eq(schema.brandAssets.id, assetId)).get();
  if (!a || a.status === "failed") return;
  const images = a.kind === "image"
    ? [await sharp(absPath(a.path)).resize({ width: 768, height: 768, fit: "inside" }).jpeg({ quality: 80 }).toBuffer()]
    : await (await import("./readyCopy")).videoFrames(absPath(a.clipPath || a.path));
  const r = await visionJson<{ description?: string; tags?: string[]; good_for?: string; quality?: string }>(
    DESCRIBE, `Kind: ${a.kind}\nThe owner's label: ${a.label}\nThe owner's note: ${a.note || "none"}`, images,
  );
  const tags = [...(r.data.tags || []), r.data.good_for ? `for:${r.data.good_for}` : "", r.data.quality ? `quality:${r.data.quality}` : ""].filter(Boolean).slice(0, 10);
  db.update(schema.brandAssets).set({ description: String(r.data.description || "").slice(0, 600), tags: JSON.stringify(tags), status: "described" })
    .where(eq(schema.brandAssets.id, assetId)).run();
}

export function deleteAsset(customerId: string, assetId: string) {
  const a = db.select().from(schema.brandAssets).where(and(eq(schema.brandAssets.id, assetId), eq(schema.brandAssets.customerId, customerId))).get();
  if (!a) return false;
  db.delete(schema.brandAssets).where(eq(schema.brandAssets.id, assetId)).run();
  const dir = path.join(STORAGE_ROOT, path.posix.dirname(a.path));
  if (dir.startsWith(path.join(STORAGE_ROOT, customerId, "assets"))) fs.rmSync(dir, { recursive: true, force: true });
  return true;
}

/** The planner's view: usable assets (not "poor"), least used first. */
export function assetsForPlanning(customerId: string) {
  return db.select().from(schema.brandAssets)
    .where(and(eq(schema.brandAssets.customerId, customerId), inArray(schema.brandAssets.status, ["ready", "described"])))
    .all()
    .filter((a) => !a.tags.includes("quality:poor") && (a.kind === "image" || a.clipPath))
    .sort((x, y) => x.usedCount - y.usedCount)
    .slice(0, 40);
}

export function assetById(customerId: string, id: unknown) {
  if (typeof id !== "string" || !id) return null;
  return db.select().from(schema.brandAssets).where(and(eq(schema.brandAssets.id, id), eq(schema.brandAssets.customerId, customerId))).get() ?? null;
}

export function markAssetUsed(id: string) {
  const a = db.select().from(schema.brandAssets).where(eq(schema.brandAssets.id, id)).get();
  if (a) db.update(schema.brandAssets).set({ usedCount: a.usedCount + 1 }).where(eq(schema.brandAssets.id, id)).run();
}

/** What the uploader component shows. */
export function assetViews(customerId: string) {
  return listAssets(customerId).map((a) => ({
    id: a.id, kind: a.kind, thumb: mediaUrl(a.thumbPath), label: a.label, note: a.note, description: a.description, status: a.status, error: a.error,
  }));
}
