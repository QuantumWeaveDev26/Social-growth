import React from "react";
import { AbsoluteFill, Easing, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import type { Caption, TikTokPage } from "@remotion/captions";
import type { ReelBeat } from "../ReelShort";

export const FONT = "Poppins"; // loaded by ReelShort (500/700/800)
export const SERIF = "Playfair Display";
(
  [
    ["700", "normal"],
    ["900", "normal"],
    ["400", "italic"],
    ["700", "italic"],
  ] as const
).forEach(([w, s]) => loadFont({ family: SERIF, url: staticFile(`fonts/playfair-display-latin-${w}-${s}.woff2`), weight: w, style: s }));

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ease = Easing.bezier(0.16, 1, 0.3, 1);
/** Instagram Reels UI covers roughly the bottom 320 px and the right 140 px; keep text out of it. */
export const SAFE = { top: 150, bottom: 340, side: 80, right: 140 };
export const W = 1080;
const CLIP_SEC = 8;

// ---------------------------------------------------------------- text parsing
export type Word = { w: string; em: boolean };
export type Parsed = {
  /** Headline words; `em` marks the keyword(s) each style makes big / coloured / highlighted. */
  words: Word[];
  /** "a | b | c" (or one item per line) turns the beat into a list / checklist. */
  list: string[] | null;
  /** First emoji in the text, pulled out and shown as a sticker by styles that use it. */
  emoji: string | null;
  /** First number (e.g. "3x", "70%", "1,200"), for count-up animations. */
  number: { value: number; decimals: number; prefix: string; suffix: string } | null;
};

const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;

/**
 * On-screen text → words + keyword. Wrap words in *asterisks* to choose the keyword;
 * otherwise the longest word is the keyword.
 */
export function parseText(text: string): Parsed {
  const emoji = (text.match(EMOJI) || [])[0] || null;
  const clean = text.replace(EMOJI, "").replace(/[ \t]+/g, " ").trim();
  const parts = clean
    .split(/\s*(?:\||\n|•)\s*/)
    .map((s) => s.replace(/\*/g, "").trim())
    .filter(Boolean);
  if (parts.length >= 2) return { words: [], list: parts, emoji, number: null };
  const toks = clean.split(" ").filter((t) => t && t !== "*");
  let words: Word[];
  if (/\*[^*]+\*/.test(clean)) {
    let on = false;
    words = toks.map((tok) => {
      if (tok.startsWith("*")) on = true;
      const w = { w: tok.replace(/\*/g, ""), em: on };
      if (tok.endsWith("*") && (tok.length > 1 || !tok.startsWith("*"))) on = false;
      return w;
    });
  } else {
    let best = -1;
    let bestLen = 0;
    toks.forEach((t, i) => {
      const l = t.replace(/[^\p{L}\p{N}]/gu, "").length;
      if (l >= bestLen) {
        best = i;
        bestLen = l;
      }
    });
    words = toks.map((w, i) => ({ w, em: i === best }));
  }
  const m = clean.replace(/\*/g, "").match(/(^|\s)([^\s\d]*)(\d[\d,]*(?:\.\d+)?)(\S*)/);
  const number = m
    ? { value: parseFloat(m[3].replace(/,/g, "")), decimals: (m[3].split(".")[1] || "").length, prefix: m[2], suffix: m[4] }
    : null;
  return { words, list: null, emoji, number };
}

/** Split words into [before keyword] [keyword run] [after keyword], keeping reading order. */
export function emphasisLines(words: Word[]): { pre: string; em: string; post: string } {
  const first = words.findIndex((w) => w.em);
  if (first < 0) return { pre: words.map((w) => w.w).join(" "), em: "", post: "" };
  let last = first;
  while (last + 1 < words.length && words[last + 1].em) last++;
  const j = (a: Word[]) => a.map((w) => w.w).join(" ");
  return { pre: j(words.slice(0, first)), em: j(words.slice(first, last + 1)), post: j(words.slice(last + 1)) };
}

/** Font size that keeps `text` (its longest word) inside `width` px. */
export function fit(text: string, width: number, max: number, min = 36, charW = 0.6): number {
  const longest = text.split(/\s+/).reduce((a, w) => Math.max(a, w.length), 1);
  return Math.round(Math.max(min, Math.min(max, width / (longest * charW))));
}

/** Pick dark or white text for a background colour. */
export function readableOn(hex: string): string {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0").slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.6 ? "#111111" : "#FFFFFF";
}

// ---------------------------------------------------------------- shared visuals
/** Animated film grain. */
export const Grain: React.FC<{ opacity?: number; blend?: React.CSSProperties["mixBlendMode"] }> = ({ opacity = 0.1, blend = "multiply" }) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 6;
  return (
    <AbsoluteFill style={{ opacity, mixBlendMode: blend, pointerEvents: "none" }}>
      <svg width="100%" height="100%">
        <filter id={`grain${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#grain${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

/** The beat's photo or clip, filling its box. */
export const Media: React.FC<{ beat: ReelBeat; len: number; filter?: string; imgStyle?: React.CSSProperties }> = ({ beat, len, filter, imgStyle }) => {
  const { fps } = useVideoConfig();
  const base: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", filter, ...imgStyle };
  if (beat.video) {
    const rate = Math.min(1, Math.max(0.9, ((beat.clipSec || CLIP_SEC) * fps) / Math.max(1, len)));
    return <Video src={staticFile(beat.video)} muted objectFit="cover" playbackRate={rate} style={base} />;
  }
  return <Img src={staticFile(beat.image)} style={base} />;
};

/** Word currently being spoken (or the last one, until the next starts). */
export function captionAt(captions: Caption[], ms: number): number {
  let c = -1;
  for (let i = 0; i < captions.length; i++) {
    if (captions[i].startMs <= ms) c = i;
    else break;
  }
  return c;
}

// ---------------------------------------------------------------- style contract
export type SceneProps = {
  beat: ReelBeat;
  parsed: Parsed;
  index: number;
  /** Frames this scene is on screen, including the overlap into the next scene. */
  len: number;
  /** Frame (local) where the next scene starts. */
  cutAt: number;
  first: boolean;
  accent: string;
};
export type CaptionProps = { page: TikTokPage; accent: string; beatIndex: number; /** beat index at a reel time (ms), for pages that span a cut */ beatAt: (ms: number) => number };
export type OverlayProps = { captions: Caption[]; beats: ReelBeat[]; accent: string; endStart: number };
export type EndProps = { accent: string; logo: string | null; businessName: string; line: string };

export type EditStyle = {
  label: string;
  /** Frames the next scene overlaps the previous one (0 = hard cut). */
  overlap: number;
  Scene: React.FC<SceneProps>;
  /** Caption block per caption page (bottom of the frame). */
  Caption?: React.FC<CaptionProps>;
  /** Full-length layer above the scenes (e.g. word-by-word kinetic type). */
  Overlay?: React.FC<OverlayProps>;
  End: React.FC<EndProps>;
  /** Film grain over the whole reel. */
  grain?: number;
  progressBar?: boolean;
};
