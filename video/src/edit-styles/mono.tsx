// "Mono" — monochrome editorial: off-white paper, grain, mixed-weight type that blurs in word by word,
// greyscale photo card flying in with motion blur, a magnifier lens that reveals the keyword, list bars,
// dark end card with a text-scramble logo reveal.
import React from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, Media, SAFE, W, clamp, ease, emphasisLines, fit, type CaptionProps, type EditStyle, type EndProps, type SceneProps } from "./common";

const PAPER = "#F2F0EB";
const INK = "#121212";

const BlurWords: React.FC<{ text: string; delay: number; style: React.CSSProperties }> = ({ text, delay, style }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: "0.25em", ...style }}>
      {text.split(" ").map((w, i) => {
        const a = interpolate(frame - delay - i * 3, [0, 9], [0, 1], { ...clamp, easing: ease });
        return (
          <span key={i} style={{ display: "inline-block", opacity: a, filter: `blur(${(1 - a) * 12}px)`, translate: `0px ${(1 - a) * 26}px` }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

const Scene: React.FC<SceneProps> = ({ beat, parsed, index, len, cutAt, first }) => {
  const frame = useCurrentFrame();
  const dir = index % 2 ? -1 : 1;
  const fadeIn = first ? 1 : interpolate(frame, [0, 6], [0, 1], clamp);
  const fly = first ? 1 : interpolate(frame, [0, 16], [0, 1], { ...clamp, easing: ease });
  const out = interpolate(frame, [cutAt - 2, len], [0, 1], clamp);
  const { pre, em, post } = emphasisLines(parsed.words);
  const lens = index % 3 === 1 && !!em && !parsed.list;
  const lensX = interpolate(frame, [4, 26], [-260, W + 260], { ...clamp, easing: ease });
  const t0 = first ? 0 : 4;
  return (
    <AbsoluteFill style={{ opacity: fadeIn, filter: out ? `blur(${out * 14}px)` : undefined, scale: String(1 + out * 0.05) }}>
      <AbsoluteFill style={{ backgroundColor: PAPER }} />
      <AbsoluteFill
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(0,0,0,0.035) 0 1px, transparent 1px 96px), repeating-linear-gradient(90deg, rgba(0,0,0,0.035) 0 1px, transparent 1px 96px)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,0.28) 100%)" }} />

      {parsed.list ? (
        <div style={{ position: "absolute", top: 620, left: SAFE.side, right: SAFE.side, display: "flex", flexDirection: "column", alignItems: "center", gap: 34 }}>
          {parsed.list.map((it, i) => {
            const a = interpolate(frame - t0 - 4 - i * 10, [0, 10], [0, 1], { ...clamp, easing: ease });
            return (
              <div
                key={i}
                style={{
                  fontFamily: FONT, fontWeight: 700, fontSize: fit(it, 820, 76, 40, 0.58), color: "white", backgroundColor: INK, borderRadius: 14,
                  padding: "22px 46px", opacity: a, filter: `blur(${(1 - a) * 10}px)`, translate: `${(1 - a) * -120}px 0px`, boxShadow: "0 16px 30px rgba(0,0,0,0.18)",
                }}
              >
                {it}
              </div>
            );
          })}
        </div>
      ) : (
        <div
          style={{
            position: "absolute", top: 700, left: 130, right: 130, height: 780, borderRadius: 30, overflow: "hidden", boxShadow: "0 40px 80px rgba(0,0,0,0.28)",
            translate: `${(1 - fly) * dir * 760}px ${interpolate(frame, [0, len], [0, -26])}px`, rotate: `${(1 - fly) * dir * 8}deg`,
            filter: `blur(${(1 - fly) * 22}px)`,
          }}
        >
          <Media beat={beat} len={len} filter="grayscale(1) contrast(1.15) brightness(1.02)" imgStyle={{ scale: String(interpolate(frame, [0, len], [1.12, 1.02])) }} />
        </div>
      )}

      <div style={{ position: "absolute", top: SAFE.top + 60, left: SAFE.side, right: SAFE.side, textAlign: "center", color: INK }}>
        {pre && <BlurWords text={pre} delay={t0} style={{ fontFamily: FONT, fontWeight: 500, fontSize: 50, color: "#5d5d5d", lineHeight: 1.2 }} />}
        {em && (
          <div style={{ position: "relative" }}>
            <div style={{ clipPath: lens ? `inset(-40px ${Math.max(0, W - SAFE.side - lensX)}px -40px -40px)` : undefined }}>
              <BlurWords
                text={em}
                delay={t0 + pre.split(" ").length * 3}
                style={{ fontFamily: FONT, fontWeight: 800, fontSize: fit(em, 900, 150, 70, 0.62), lineHeight: 1.02, letterSpacing: -3 }}
              />
            </div>
            {lens && lensX < W + 200 && (
              <div style={{ position: "absolute", top: -50, left: lensX - SAFE.side - 130, width: 260, height: 260, rotate: `${Math.sin(frame / 4) * 4}deg` }}>
                <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `16px solid ${INK}`, background: "rgba(255,255,255,0.18)", boxShadow: "0 18px 40px rgba(0,0,0,0.3)" }} />
                <div style={{ position: "absolute", left: 210, top: 215, width: 34, height: 170, borderRadius: 17, backgroundColor: INK, rotate: "-40deg", transformOrigin: "top center" }} />
              </div>
            )}
          </div>
        )}
        {post && <BlurWords text={post} delay={t0 + 8 + pre.split(" ").length * 3} style={{ fontFamily: FONT, fontWeight: 500, fontSize: 50, color: "#5d5d5d", lineHeight: 1.2 }} />}
      </div>
    </AbsoluteFill>
  );
};

const Caption: React.FC<CaptionProps> = ({ page }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = page.startMs + (frame / fps) * 1000;
  const a = interpolate(frame, [0, 5], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", bottom: SAFE.bottom, left: SAFE.side, right: SAFE.right, display: "flex", justifyContent: "center", opacity: a }}>
      <div
        style={{
          fontFamily: FONT, fontWeight: 700, fontSize: 52, lineHeight: 1.25, textAlign: "center", whiteSpace: "pre-wrap", padding: "14px 30px",
          backgroundColor: "rgba(255,255,255,0.88)", borderRadius: 18, boxShadow: "0 10px 30px rgba(0,0,0,0.12)", filter: `blur(${(1 - a) * 6}px)`,
        }}
      >
        {page.tokens.map((tk) => {
          const active = tk.fromMs <= t && tk.toMs > t;
          return (
            <span key={tk.fromMs} style={{ color: tk.fromMs <= t ? INK : "#a3a3a3", textDecoration: active ? "underline" : "none", textDecorationThickness: 6, textUnderlineOffset: 10 }}>
              {tk.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*/+=";
const End: React.FC<EndProps> = ({ logo, businessName, line }) => {
  const frame = useCurrentFrame();
  const name = businessName.toUpperCase();
  const shown = name
    .split("")
    .map((ch, i) => (ch === " " || frame >= 6 + i * 2 ? ch : GLYPHS[Math.floor(random(`m${i}-${Math.floor(frame / 2)}`) * GLYPHS.length)]))
    .join("");
  const a = interpolate(frame, [0, 8], [0, 1], clamp);
  const sub = interpolate(frame, [10 + name.length * 2, 22 + name.length * 2], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: "#0E0E0E", justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 34, opacity: a }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0) 60%)" }} />
      {logo && <Img src={staticFile(logo)} style={{ width: 200, opacity: sub }} />}
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fit(name, 900, 104, 54, 0.72), color: "white", letterSpacing: 6, textAlign: "center", padding: "0 70px" }}>{shown}</div>
      {line && (
        <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 40, color: "#bdbdbd", letterSpacing: 2, opacity: sub, translate: `0px ${(1 - sub) * 16}px`, textAlign: "center", padding: "0 90px" }}>
          {line}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const mono: EditStyle = { label: "Mono editorial", overlap: 6, Scene, Caption, End, grain: 0.14 };
