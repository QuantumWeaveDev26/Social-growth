/**
 * Images and videos through the team's Flow Automator server (QuantumWeaveDev26/flow-automator), which drives
 * Google Flow with the team's Flow credits. BrandMint does NOT call Google Cloud / Vertex / Gemini APIs.
 *
 * Server address + key: Admin → Settings (stored encrypted), or the FLOW_API_URL / FLOW_API_KEY env vars.
 * We call its hosted MCP endpoint (stateless JSON-RPC): flow_generate queues a job, flow_job reports JSON status
 * with signed download links. Flow runs one job at a time, so calls here simply wait their turn.
 */
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSetting } from "./secrets";

export type Aspect = "1:1" | "4:5" | "3:4" | "9:16" | "16:9";
type Job = { id: string; status: string; progress?: string; error?: string; warnings?: string[]; links?: string[] };

const BASE = () => getSetting("FLOW_API_URL").replace(/\/$/, "");
export const flowConfigured = () => !!(BASE() && getSetting("FLOW_API_KEY"));

let rpcId = 0;
async function tool(name: string, args: Record<string, unknown>): Promise<string> {
  if (!flowConfigured()) throw new Error("Flow isn't set up: add the Flow Automator address and key in Admin → Settings");
  const res = await fetch(`${BASE()}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${getSetting("FLOW_API_KEY")}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(120_000),
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`Flow server ${res.status}: ${raw.slice(0, 200)}`);
  // JSON response, or an SSE frame ("data: {...}") if the server ever streams
  const body = raw.trim().startsWith("{") ? raw : (raw.split("\n").find((l) => l.startsWith("data:")) || "").slice(5);
  const j = JSON.parse(body);
  if (j.error) throw new Error(`Flow: ${j.error.message || JSON.stringify(j.error)}`);
  const text = (j.result?.content || []).map((c: { text?: string }) => c.text || "").join("\n");
  if (j.result?.isError) throw new Error(`Flow: ${text.slice(0, 300)}`);
  return text;
}

const mime = (b: Buffer) => (b[0] === 0x89 ? "image/png" : b[0] === 0x52 && b[8] === 0x57 ? "image/webp" : "image/jpeg");

/** Queues one Flow job and waits for it (images: ~1–3 min incl. queue, videos: ~3–10 min). Returns the first file. */
async function run(type: "image" | "video", prompt: string, o: { aspect?: Aspect; refs?: Buffer[]; refNote?: string; startFrame?: boolean; onWait?: (sec: number, progress: string) => void; timeoutMs?: number } = {}) {
  const refs = (o.refs || []).slice(0, 4).map((b) => ({ data: b.toString("base64"), mimeType: mime(b) }));
  const queued = await tool("flow_generate", {
    type, prompt: prompt.slice(0, 3900), ...(o.aspect ? { aspect: o.aspect } : {}),
    ...(refs.length ? { refs, ref_note: o.refNote || undefined, start_frame: !!o.startFrame } : {}),
  });
  const id = queued.match(/job (\w+)/)?.[1];
  if (!id) throw new Error(`Flow didn't return a job id: ${queued.slice(0, 200)}`);
  const started = Date.now();
  let fails = 0;
  const limit = o.timeoutMs ?? (type === "video" ? 45 : 25) * 60_000; // includes waiting behind other jobs
  for (;;) {
    await new Promise((r) => setTimeout(r, 8000));
    let job: Job;
    try { job = JSON.parse(await tool("flow_job", { id })); fails = 0; } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // an older Flow Automator without the flow_job tool: waiting won't help
      if (/flow_job|not found|unknown tool|method not found/i.test(msg)) throw new Error(`Flow Automator is out of date (no flow_job tool): update it on the Dell. Job ${id} may still finish there. ${msg.slice(0, 120)}`);
      console.error(`Flow poll ${id} failed:`, msg.slice(0, 200));
      if (++fails >= 15 || Date.now() - started > limit) throw e; // ~2 minutes of failures in a row
      continue; // a blip talking to the Flow server: keep waiting
    }
    o.onWait?.(Math.round((Date.now() - started) / 1000), job.progress || job.status);
    if (job.status === "done") {
      const link = job.links?.[0];
      if (!link) throw new Error("Flow finished but returned no file");
      const r = await fetch(link, { signal: AbortSignal.timeout(300_000) });
      if (!r.ok) throw new Error(`Flow download ${r.status}`);
      return { buf: Buffer.from(await r.arrayBuffer()), warnings: job.warnings || [], jobId: id };
    }
    if (job.status === "failed" || job.status === "cancelled") throw new Error(`Flow ${type} ${job.status}: ${job.error || "no reason given"}`);
    if (Date.now() - started > limit) throw new Error(`Flow ${type} took longer than ${Math.round(limit / 60000)} minutes (job ${id} is ${job.status}${job.progress ? `: ${job.progress}` : ""})`);
  }
}

/** Admin test: lists this key's recent jobs on the Flow server (no credits used). */
export async function flowPing() {
  const t0 = Date.now();
  const text = await tool("flow_list_jobs", { limit: 1 });
  return { ms: Date.now() - t0, worker: (text.split("\n")[0] || "").slice(0, 160) };
}

/** One image from Flow (any format Flow returns is converted to PNG). Uses the team's Flow credits (no per-image bill). */
export async function flowImage(prompt: string, aspect: Aspect, refs: Buffer[] = [], refNote = "") {
  const r = await run("image", prompt, { aspect, refs, refNote });
  const sharp = (await import("sharp")).default;
  return { png: await sharp(r.buf).png().toBuffer(), costUsd: 0, warnings: r.warnings };
}

/**
 * A vertical clip from Flow (Veo inside Flow). With a start image, Flow animates from it (first frame).
 * Flow chooses the length (usually 8 s); the reel renderer trims each clip to its scene.
 */
export async function flowVideo(startImage: string | null, prompt: string, o: { onWait?: (sec: number) => void; refs?: Buffer[] } = {}) {
  const refs: Buffer[] = [];
  if (startImage) {
    const sharp = (await import("sharp")).default;
    refs.push(await sharp(fs.readFileSync(startImage)).resize(1080, 1920, { fit: "cover", position: "attention" }).jpeg({ quality: 92 }).toBuffer());
  }
  refs.push(...(o.refs || []));
  const r = await run("video", prompt, { aspect: "9:16", refs, startFrame: !!startImage, refNote: startImage ? "the first image is the first frame" : undefined, onWait: (s) => o.onWait?.(s) });
  return { mp4: r.buf, costUsd: 0, warnings: r.warnings };
}

/** Whether this client's reels use moving clips (Flow video) instead of still scenes: everyone (REEL_VIDEO=on) or per client. */
export function videoFor(customerId: string) {
  if (!flowConfigured()) return false;
  if (process.env.REEL_VIDEO === "on") return true;
  return db.select().from(schema.kv).where(eq(schema.kv.key, `veo_for:${customerId}`)).get()?.value === "1";
}
export function setVideoFor(customerId: string, on: boolean) {
  db.insert(schema.kv).values({ key: `veo_for:${customerId}`, value: on ? "1" : "0" })
    .onConflictDoUpdate({ target: schema.kv.key, set: { value: on ? "1" : "0" } }).run();
}

/** Motion direction for one reel scene: action first, then style and continuity, then what to avoid. */
export const motionPrompt = (visual: string, motion = "") => {
  const action = motion.trim() || `Slow, steady push-in on this scene: ${visual}. Only gentle natural life: soft light changes, slight fabric movement, background softly out of focus.`;
  return [
    action,
    `Scene context: ${visual}.`,
    "Style: real documentary footage filmed on a tripod or slider with a cinema camera, calm and unhurried, natural skin tones and textures, real-world physics, real-time speed, shallow depth of field.",
    "Continuity: the whole shot is the same moment as the provided image. Every object stays where it is, the same number of items stays in frame, and shapes, sizes, colours and printed designs never change. People stay in place and only move a little (breathing, blinking, a soft smile). Hands stay still.",
    "No text, letters, captions, signs with words, logos or watermarks. No dialogue, no music, no lip-sync.",
    `Avoid: ${VIDEO_AVOID}.`,
  ].join(" ");
};
export const VIDEO_AVOID = [
  "morphing", "objects appearing or disappearing", "objects duplicating", "changing number of items", "shape-shifting products",
  "warped surfaces", "deformed hands", "extra fingers", "content changing on screens", "flickering", "sudden scene changes",
  "fast camera movement", "slow motion", "distorted faces", "text", "subtitles", "watermark",
].join(", ");

/** Admin test: films one clip from this client's most recent image and records the result. */
export async function runVideoTest(customerId: string) {
  const { saveFile, absPath } = await import("./storage");
  const { desc, and, isNotNull } = await import("drizzle-orm");
  const set = (v: Record<string, unknown>) => {
    const value = JSON.stringify({ ...v, at: Date.now() });
    db.insert(schema.kv).values({ key: `veo_test:${customerId}`, value }).onConflictDoUpdate({ target: schema.kv.key, set: { value } }).run();
  };
  const item = db.select().from(schema.contentItems)
    .where(and(eq(schema.contentItems.customerId, customerId), isNotNull(schema.contentItems.thumbPath)))
    .orderBy(desc(schema.contentItems.updatedAt)).get();
  if (!item?.thumbPath) { set({ status: "failed", error: "This client has no images yet to film." }); return; }
  set({ status: "running", source: item.thumbPath });
  try {
    const brief = JSON.parse(item.brief || "{}");
    const v = await flowVideo(absPath(item.thumbPath), motionPrompt(String(brief.topic || brief.title || "the scene in the photo")), {
      onWait: (sec) => set({ status: "running", source: item.thumbPath, waited: sec }),
    });
    const out = saveFile(`${customerId}/veo-test/test-${Date.now()}.mp4`, v.mp4);
    set({ status: "done", path: out, source: item.thumbPath, costUsd: 0, model: "Google Flow", warnings: v.warnings });
  } catch (e) {
    set({ status: "failed", error: String(e instanceof Error ? e.message : e).slice(0, 400), source: item.thumbPath });
  }
}
export function videoTestResult(customerId: string) {
  const v = db.select().from(schema.kv).where(eq(schema.kv.key, `veo_test:${customerId}`)).get()?.value;
  return v ? (JSON.parse(v) as { status: string; path?: string; error?: string; waited?: number; costUsd?: number; model?: string; warnings?: string[]; at: number }) : null;
}
