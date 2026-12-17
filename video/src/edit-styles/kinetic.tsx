// "Kinetic" — type-only motion edit: solid brand colour / black, every spoken word snaps in huge with vertical
// motion blur, hook beats open with the keyword stacked and scrolling, circle wipes between beats from a
// swinging pendulum dot, small circular photo, logo pop end card.
import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, Media, captionAt, clamp, ease, emphasisLines, fit, parseText, readableOn, type EditStyle, type EndProps, type OverlayProps, type SceneProps } from "./common";

const DARK = "#0B0B0B";
const isDark = (i: number) => i % 2 === 1;
/** Beats that open with the stacked-word hook (and hide the spoken word meanwhile). */
const hasStack = (i: number) => i % 2 === 0;
const STACK_FRAMES = 24;
const DOT_Y = 330;

const palette = (i: number, accent: string) => {
  const dark = isDark(i);
  const bg = dark ? DARK : accent;
  const ink = dark ? "#FFFFFF" : readableOn(accent);
  const dot = dark ? accent : ink === "#FFFFFF" ? DARK : "#FFFFFF";
  return { bg, ink, dot, dark };
};

const Pendulum: React.FC<{ color: string }> = ({ color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ang = Math.sin((frame / fps) * Math.PI * 1.4) * 20;
  return (
    <div style={{ position: "absolute", left: 539, top: -10, width: 3, height: DOT_Y + 10, backgroundColor: color, opacity: 0.6, transformOrigin: "top center", rotate: `${ang}deg` }}>
      <div style={{ position: "absolute", left: -20, bottom: -20, width: 42, height: 42, borderRadius: 21, backgroundColor: color }} />
    </div>
  );
};

const Scene: React.FC<SceneProps> = ({ beat, parsed, index, len, first, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { bg, ink, dot } = palette(index, accent);
  const wipe = first ? 160 : interpolate(frame, [0, 12], [0, 160], { ...clamp, easing: ease });
  const { em } = emphasisLines(parsed.words);
  const stackWord = (em || parsed.list?.[0] || parsed.words.map((w) => w.w).join(" ")).replace(/[^\p{L}\p{N}'&+ ]/gu, "").toUpperCase();
  const stack = hasStack(index) && !!stackWord;
  const scroll = interpolate(frame, [0, 14], [420, 0], { ...clamp, easing: ease });
  const squash = interpolate(frame, [STACK_FRAMES - 6, STACK_FRAMES], [1, 0], clamp);
  const photo = spring({ frame: frame - (stack ? STACK_FRAMES : 6), fps, config: { damping: 12, stiffness: 150 } });
  const label = parsed.list ? parsed.list.join(" · ") : parsed.words.map((w) => w.w).join(" ");
  return (
    <AbsoluteFill style={{ clipPath: `circle(${wipe}% at 50% ${(DOT_Y / 1920) * 100}%)`, backgroundColor: bg }}>
      <Pendulum color={dot} />
      {stack && squash > 0 && (
        <div style={{ position: "absolute", top: 960 - 4.5 * fit(stackWord, 960, 150, 60, 0.7), left: 0, right: 0, translate: `0px ${scroll}px`, scale: `1 ${squash}`, transformOrigin: "center 50%" }}>
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} style={{ fontFamily: FONT, fontWeight: 800, fontSize: fit(stackWord, 960, 150, 60, 0.7), lineHeight: 1, color: ink, opacity: i === 4 ? 1 : 0.22, textAlign: "center", letterSpacing: -2 }}>
              {i === 4 && stackWord.length > 1 ? (
                <>
                  {stackWord.slice(0, 1)}
                  <span style={{ color: dot }}>{stackWord.slice(1, 2)}</span>
                  {stackWord.slice(2)}
                </>
              ) : (
                stackWord
              )}
            </div>
          ))}
        </div>
      )}
      {(!stack || squash < 1) && label && (
        <div style={{ position: "absolute", top: 440, left: 120, right: 120, textAlign: "center", fontFamily: FONT, fontWeight: 700, fontSize: 34, letterSpacing: 6, textTransform: "uppercase", color: ink, opacity: 0.6 * (1 - squash * (stack ? 1 : 0)) }}>
          {label}
        </div>
      )}
      <div
        style={{
          position: "absolute", left: 540 - 200, top: 1230, width: 400, height: 400, borderRadius: 200, overflow: "hidden", border: `10px solid ${dot}`,
          scale: String(photo), opacity: photo, boxShadow: "0 24px 50px rgba(0,0,0,0.3)",
        }}
      >
        <Media beat={beat} len={len} imgStyle={{ scale: String(interpolate(frame, [0, len], [1.05, 1.18])) }} />
      </div>
    </AbsoluteFill>
  );
};

/** The spoken word, huge, one at a time. */
const Overlay: React.FC<OverlayProps> = ({ captions, beats, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  let bi = 0;
  beats.forEach((b, k) => {
    if (b.startSec * 1000 <= ms) bi = k;
  });
  const local = frame - Math.round(beats[bi]?.startSec * fps || 0);
  if (hasStack(bi) && local < STACK_FRAMES && (beats[bi]?.text || "").trim()) return null;
  const c = captionAt(captions, ms);
  if (c < 0) return null;
  const cap = captions[c];
  // blank in long pauses
  if (ms > cap.endMs + 500 && (!captions[c + 1] || captions[c + 1].startMs > ms)) return null;
  const word = cap.text.trim();
  const display = word.replace(/[^\p{L}\p{N}'%&+?!.,-]/gu, "");
  const shown = display.replace(/[.,]$/, "").length >= 6 ? display.toUpperCase() : display.toLowerCase();
  const { ink } = palette(bi, accent);
  const keyword = beats[bi] ? emphasisLines(parseText(beats[bi].text || "").words).em.toLowerCase() : "";
  const isKey = keyword && keyword.includes(display.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase()) && display.length > 2;
  const f0 = Math.round((cap.startMs / 1000) * fps);
  const a = interpolate(frame - f0, [0, 4], [0, 1], { ...clamp, easing: ease });
  const size = fit(shown, 940, 230, 70, 0.66);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", pointerEvents: "none" }}>
      <div
        style={{
          fontFamily: FONT, fontWeight: 800, fontSize: size, lineHeight: 1, letterSpacing: -2, color: isKey && isDark(bi) ? accent : ink,
          translate: `0px ${(1 - a) * 90}px`, scale: `1 ${1 + (1 - a) * 0.35}`, filter: a < 1 ? `blur(${(1 - a) * 10}px)` : undefined, opacity: Math.min(1, a * 2),
          marginTop: -60, padding: "0 60px", textAlign: "center",
        }}
      >
        {shown}
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC<EndProps> = ({ accent, logo, businessName, line }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ink = readableOn(accent);
  const a = spring({ frame, fps, config: { damping: 7, stiffness: 140 } });
  const b = spring({ frame: frame - 8, fps, config: { damping: 12, stiffness: 160 } });
  const c = spring({ frame: frame - 14, fps, config: { damping: 12, stiffness: 160 } });
  const wipe = interpolate(frame, [0, 12], [0, 160], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ backgroundColor: accent, clipPath: `circle(${wipe}% at 50% 50%)`, justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 30, padding: 90 }}>
      {logo ? (
        <Img src={staticFile(logo)} style={{ width: 280, scale: String(a), rotate: `${(1 - a) * -30}deg` }} />
      ) : (
        <div style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: ink, scale: String(a) }} />
      )}
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fit(businessName.toUpperCase(), 900, 100, 54, 0.68), color: ink, letterSpacing: -1, textAlign: "center", opacity: b, translate: `0px ${(1 - b) * 50}px` }}>
        {businessName.toUpperCase()}
      </div>
      {line && (
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 42, color: accent, backgroundColor: ink, borderRadius: 999, padding: "14px 38px", textAlign: "center", scale: String(c), opacity: c }}>
          {line}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const kinetic: EditStyle = { label: "Kinetic type", overlap: 12, Scene, Overlay, End };
