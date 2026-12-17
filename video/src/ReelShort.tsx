import React, { useMemo } from "react";
import { AbsoluteFill, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio, Video } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import { createTikTokStyleCaptions } from "@remotion/captions";
import type { Caption, TikTokPage } from "@remotion/captions";
import { StyledReel } from "./edit-styles/StyledReel";
import { EDIT_STYLES, type EditStyleName } from "./edit-styles";

const FONT = "Poppins";
[500, 700, 800].forEach((w) => loadFont({ family: FONT, url: staticFile(`fonts/poppins-latin-${w}-normal.woff2`), weight: String(w) }));

export type ReelBeat = { startSec: number; text: string; image: string; video?: string | null; clipSec?: number };
const CLIP_SEC = 8; // default generated clip length

/** Colour grade presets applied to every photo and clip. */
export type ReelLook = "clean" | "bold" | "warm" | "cool";
const LOOKS: Record<ReelLook, string> = {
  clean: "contrast(1.04) saturate(1.06)",
  bold: "contrast(1.12) saturate(1.18) brightness(0.98)",
  warm: "contrast(1.06) saturate(1.1) sepia(0.12) brightness(1.02)",
  cool: "contrast(1.08) saturate(0.95) hue-rotate(-6deg) brightness(1.01)",
};

export type ReelShortProps = {
  audio: string;
  durationSec: number;
  beats: ReelBeat[];
  captions: Caption[];
  businessName: string;
  cover: string;
  accent: string;
  logo: string | null;
  // ---- studio options (all optional, so older callers render unchanged apart from the polish) ----
  /** Background music bed (staticFile path). Ducked under the voice, louder on the end card, faded out. */
  music?: string | null;
  /** Music level while the voice speaks (0–1). Default 0.12. */
  musicVolume?: number;
  /** Colour grade preset. Default "clean". */
  look?: ReelLook;
  /** End-card call to action, e.g. "Click the link below". Falls back to `cover`. */
  cta?: string;
  /** Thin progress bar at the top (watch-through cue). Default true. */
  progressBar?: boolean;
  /**
   * Edit style. "studio" (default) is the look above; the others are full re-edits inspired by
   * short-form motion-design reels: "mono" | "punch" | "kinetic" | "editorial" | "collage" (see edit-styles/index.ts).
   * In beat text, wrap the keyword in *asterisks* to choose it, and use "a | b | c" for a list beat.
   */
  editStyle?: EditStyleName;
};

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/** Cross-dissolve length between scenes, in frames. */
const XFADE = 9;
/** Instagram Reels UI covers roughly the bottom 320 px and the right 140 px; keep text out of it. */
const SAFE = { top: 150, bottom: 340, side: 80, right: 140 };

// alternate camera moves so consecutive photos don't all zoom the same way
const MOVES = [
  { s: [1.04, 1.14], x: [0, 0], y: [0, -1.5] },
  { s: [1.14, 1.05], x: [-2, 2], y: [0, 0] },
  { s: [1.06, 1.16], x: [2, -1], y: [1, -1] },
  { s: [1.12, 1.04], x: [0, 0], y: [-1.5, 1] },
];

const Scene: React.FC<{ beat: ReelBeat; accent: string; len: number; cutAt: number; index: number; look: ReelLook; first: boolean }> = ({ beat, accent, len, cutAt, index, look, first }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = MOVES[index % MOVES.length];
  const kb = (r: number[]) => interpolate(frame, [0, len], r, { ...clamp, easing: Easing.inOut(Easing.quad) });
  // fade in over the previous scene (the first scene cuts in hard: the first second must be instant)
  const fadeIn = first ? 1 : interpolate(frame, [0, XFADE], [0, 1], clamp);
  // tiny "punch" on every new scene so cuts land
  const punch = first ? 1 : interpolate(frame, [0, XFADE + 4], [1.035, 1], { ...clamp, easing: ease });
  const textIn = spring({ frame: frame - (first ? 0 : 4), fps, config: { damping: 14, stiffness: 160, mass: 0.7 } });
  // the text card leaves by the cut, so it never overlaps the next scene's card during the dissolve
  const textOut = interpolate(frame, [cutAt - 5, cutAt], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ opacity: fadeIn }}>
      <AbsoluteFill style={{ filter: LOOKS[look], scale: String(punch) }}>
        {beat.video ? (
          // real motion clip at (near) normal speed: clips are filmed to fit the scene, so at most a 10% slow-down
          <Video src={staticFile(beat.video)} muted objectFit="cover" playbackRate={Math.min(1, Math.max(0.9, ((beat.clipSec || CLIP_SEC) * fps) / Math.max(1, len)))} style={{ width: "100%", height: "100%" }} />
        ) : (
          <Img
            src={staticFile(beat.image)}
            style={{ width: "100%", height: "100%", objectFit: "cover", scale: String(kb(m.s)), translate: `${kb(m.x)}% ${kb(m.y)}%` }}
          />
        )}
      </AbsoluteFill>
      {/* grade: top/bottom shade for legibility + soft vignette */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 56%, rgba(0,0,0,0.62) 100%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.35) 100%)" }} />
      {beat.text && (
        <div style={{ position: "absolute", top: SAFE.top + 30, left: SAFE.side, right: SAFE.side, display: "flex", justifyContent: "center" }}>
          <div
            style={{
              fontFamily: FONT, fontWeight: 800, fontSize: first ? 78 : 68, lineHeight: 1.08, color: "white", textAlign: "center",
              backgroundColor: accent, padding: "22px 38px", borderRadius: 24, boxShadow: "0 14px 40px rgba(0,0,0,0.35)",
              opacity: first ? textOut : Math.min(textIn, textOut),
              scale: String(interpolate(textIn, [0, 1], [0.82, 1])),
              translate: `0px ${interpolate(textIn, [0, 1], [-30, 0])}px`,
            }}
          >
            {beat.text}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const CaptionPage: React.FC<{ page: TikTokPage; accent: string }> = ({ page, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = page.startMs + (frame / fps) * 1000;
  const pageIn = interpolate(frame, [0, 4], [0, 1], clamp);
  return (
    <div
      style={{
        position: "absolute", bottom: SAFE.bottom, left: SAFE.side, right: SAFE.right, textAlign: "center", fontFamily: FONT, fontWeight: 800,
        fontSize: 64, lineHeight: 1.18, whiteSpace: "pre-wrap", textShadow: "0 4px 18px rgba(0,0,0,0.75)", opacity: pageIn,
        translate: `0px ${interpolate(pageIn, [0, 1], [12, 0])}px`,
      }}
    >
      {page.tokens.map((tk) => {
        const active = tk.fromMs <= t && tk.toMs > t;
        // active word pops: quick scale up then settle
        const since = Math.max(0, t - tk.fromMs);
        const pop = active ? interpolate(since, [0, 90, 180], [1, 1.12, 1.06], clamp) : 1;
        // keep the space between words outside the highlight pill
        const lead = tk.text.match(/^\s*/)?.[0] || "";
        return (
          <React.Fragment key={tk.fromMs}>
            {lead}
            <span
              style={{
                display: "inline-block",
                scale: String(pop),
                ...(active
                  ? { backgroundColor: accent, color: "white", borderRadius: 14, padding: "0 10px", textShadow: "none" }
                  : { color: tk.toMs <= t ? "white" : "rgba(255,255,255,0.88)" }),
              }}
            >
              {tk.text.slice(lead.length)}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const EndCard: React.FC<{ accent: string; logo: string | null; businessName: string; line: string }> = ({ accent, logo, businessName, line }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = spring({ frame, fps, config: { damping: 13, stiffness: 150 } });
  const b = spring({ frame: frame - 6, fps, config: { damping: 15, stiffness: 140 } });
  const c = spring({ frame: frame - 12, fps, config: { damping: 15, stiffness: 140 } });
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 38%, ${accent} 0%, ${accent} 45%, rgba(0,0,0,0.35) 140%), ${accent}`,
        justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 34, padding: 90,
        opacity: interpolate(frame, [0, 8], [0, 1], clamp),
      }}
    >
      {logo && <Img src={staticFile(logo)} style={{ width: 260, scale: String(interpolate(a, [0, 1], [0.6, 1])), opacity: a }} />}
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 84, color: "white", textAlign: "center", lineHeight: 1.05, opacity: b, translate: `0px ${interpolate(b, [0, 1], [24, 0])}px` }}>
        {businessName}
      </div>
      {line && (
        <div
          style={{
            fontFamily: FONT, fontWeight: 700, fontSize: 44, color: accent, backgroundColor: "white", borderRadius: 999, padding: "16px 40px",
            textAlign: "center", opacity: c, scale: String(interpolate(c, [0, 1], [0.85, 1])),
          }}
        >
          {line}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const ReelShort: React.FC<ReelShortProps> = (p) => {
  const style = p.editStyle;
  if (style && style !== "studio" && style in EDIT_STYLES) return <StyledReel {...p} editStyle={style} />;
  // strip *keyword* markers, which only the edit styles use
  return <StudioReel {...p} beats={p.beats.map((b) => ({ ...b, text: (b.text || "").replace(/\*/g, "") }))} />;
};

const StudioReel: React.FC<ReelShortProps> = (p) => {
  const { fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const look = p.look && LOOKS[p.look] ? p.look : "clean";
  const { pages } = useMemo(() => createTikTokStyleCaptions({ captions: p.captions, combineTokensWithinMilliseconds: 1100 }), [p.captions]);
  const endStart = Math.round(p.durationSec * fps);
  const bed = p.musicVolume ?? 0.12;
  // music: duck under the voice, lift on the end card, fade in/out
  const musicVol = (f: number) => {
    const fadeIn = interpolate(f, [0, 10], [0, 1], clamp);
    const lift = interpolate(f, [endStart - 6, endStart + 6], [bed, Math.min(0.4, bed * 3)], clamp);
    const fadeOut = interpolate(f, [durationInFrames - 20, durationInFrames - 1], [1, 0], clamp);
    return fadeIn * lift * fadeOut;
  };
  return (
    <AbsoluteFill style={{ backgroundColor: "#0d1512" }}>
      <Audio src={staticFile(p.audio)} />
      {p.music && <Audio src={staticFile(p.music)} volume={musicVol} />}
      {p.beats.map((b, i) => {
        const from = Math.round(b.startSec * fps);
        const to = i < p.beats.length - 1 ? Math.round(p.beats[i + 1].startSec * fps) : endStart;
        // every scene but the last runs XFADE frames longer, so the next one dissolves over it
        const len = Math.max(1, to - from) + (i < p.beats.length - 1 ? XFADE : 0);
        return (
          <Sequence key={i} from={from} durationInFrames={len}>
            <Scene beat={b} accent={p.accent} len={len} cutAt={Math.max(1, to - from)} index={i} look={look} first={i === 0} />
          </Sequence>
        );
      })}
      {pages.map((pg, i) => {
        const from = Math.round((pg.startMs / 1000) * fps);
        const next = pages[i + 1];
        const to = Math.min(endStart, next ? Math.round((next.startMs / 1000) * fps) : endStart);
        if (to <= from) return null;
        return (
          <Sequence key={`c${i}`} from={from} durationInFrames={to - from}>
            <CaptionPage page={pg} accent={p.accent} />
          </Sequence>
        );
      })}
      {p.progressBar !== false && frame < endStart && (
        <div style={{ position: "absolute", top: 0, left: 0, height: 8, width: `${(frame / Math.max(1, endStart)) * 100}%`, backgroundColor: p.accent, opacity: 0.9 }} />
      )}
      {p.logo && frame < endStart && (
        <Img src={staticFile(p.logo)} style={{ position: "absolute", left: SAFE.side - 30, top: 46, width: 120, opacity: 0.92 }} />
      )}
      <Sequence from={endStart} durationInFrames={Math.max(1, durationInFrames - endStart)}>
        <EndCard accent={p.accent} logo={p.logo} businessName={p.businessName} line={p.cta || p.cover} />
      </Sequence>
    </AbsoluteFill>
  );
};
