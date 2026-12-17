#!/usr/bin/env node
// Quality check for a rendered reel, before it goes to review.
//   node scripts/qc.mjs out/reel.mp4 [--json]
// Checks: 1080x1920, 30 fps, H.264 + AAC, 10–90 s long, no black stretch over 0.5 s,
// integrated loudness near the Instagram target (-14 LUFS, accepted -18 to -10), true peak <= -1 dBTP.
// Exit code 0 = pass, 1 = fail. Needs ffmpeg + ffprobe on PATH.
import { execFileSync, spawnSync } from "node:child_process";

const file = process.argv[2];
const asJson = process.argv.includes("--json");
if (!file) {
  console.error("usage: node scripts/qc.mjs <video.mp4> [--json]");
  process.exit(2);
}

const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file]).toString());
const v = probe.streams.find((s) => s.codec_type === "video");
const a = probe.streams.find((s) => s.codec_type === "audio");
const dur = Number(probe.format.duration);
const [n, d] = (v?.r_frame_rate || "0/1").split("/").map(Number);
const fps = d ? n / d : 0;

// one ffmpeg pass: black frames + EBU R128 loudness
const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-vf", "blackdetect=d=0.5:pix_th=0.08", "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const log = r.stderr || "";
const blacks = [...log.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => ({ start: Number(m[1]), end: Number(m[2]) }));
const summary = log.slice(log.lastIndexOf("Summary:"));
const lufs = Number((summary.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1]);
const peak = Number((summary.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1]);

const checks = [
  { name: "size 1080x1920", ok: v?.width === 1080 && v?.height === 1920, value: `${v?.width}x${v?.height}` },
  { name: "30 fps", ok: Math.abs(fps - 30) < 0.01, value: fps.toFixed(2) },
  { name: "H.264 video", ok: v?.codec_name === "h264", value: v?.codec_name },
  { name: "AAC audio", ok: a?.codec_name === "aac", value: a?.codec_name || "none" },
  { name: "length 10–90 s", ok: dur >= 10 && dur <= 90, value: `${dur.toFixed(1)} s` },
  { name: "no black stretch > 0.5 s", ok: blacks.length === 0, value: blacks.map((b) => `${b.start.toFixed(1)}–${b.end.toFixed(1)} s`).join(", ") || "none" },
  { name: "loudness -18 to -10 LUFS (target -14)", ok: lufs >= -18 && lufs <= -10, value: Number.isFinite(lufs) ? `${lufs} LUFS` : "unknown" },
  { name: "true peak <= -1 dBTP", ok: Number.isFinite(peak) && peak <= -1, value: Number.isFinite(peak) ? `${peak} dBTP` : "unknown" },
];
const pass = checks.every((c) => c.ok);

if (asJson) console.log(JSON.stringify({ file, pass, checks }));
else {
  for (const c of checks) console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name}: ${c.value}`);
  console.log(pass ? "\nReel passes." : "\nReel needs fixing.");
}
process.exit(pass ? 0 : 1);
