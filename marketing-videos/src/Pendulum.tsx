import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/800.css";

/**
 * "Pendulum" format: a thin string with one dot swings across a black screen. Each swing wipes the old line
 * away and reveals the next: question (grey) → answer (white, the dot lands as its full stop).
 */
const BG = "#0B0D0C";
const DOT = "#22C58E"; // BrandMint mint
const Q = "#8E9591";
const FONT = "'Plus Jakarta Sans', sans-serif";

type State = { kind: "q" | "a"; lines: string[] };
export const STATES: State[] = [
  { kind: "q", lines: ["Need", "daily posts?"] },
  { kind: "a", lines: ["Done"] },
  { kind: "q", lines: ["Need", "reels?"] },
  { kind: "a", lines: ["Done"] },
  { kind: "q", lines: ["Need", "Meta ads?"] },
  { kind: "a", lines: ["Done"] },
  { kind: "q", lines: ["Need more", "enquiries?"] },
  { kind: "a", lines: ["Done"] },
  { kind: "q", lines: ["Need", "all of it?"] },
  { kind: "a", lines: ["Book a demo"] },
];
export const BEAT = 1.2; // seconds per state
export const SWING = 0.42; // seconds the dot takes to cross
export const FPS_P = 30;
export const DURATION_P = 15 * FPS_P;

const ease = Easing.bezier(0.45, 0, 0.2, 1);

export const Pendulum: React.FC = () => {
  const frame = useCurrentFrame(); const { fps, width: W, height: H } = useVideoConfig();
  const t = frame / fps;
  const u = Math.min(W, H) / 100;

  // which state we're in, and the swing progress into it
  const k = Math.min(STATES.length - 1, Math.max(0, Math.floor((t + SWING) / BEAT)));
  const swingStart = k * BEAT - SWING;
  const p = k === 0 ? 1 : interpolate(t, [swingStart, k * BEAT], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const cur = STATES[k], prev = STATES[Math.max(0, k - 1)];

  // pendulum geometry: pivot above the frame; dot rests left of a question, or as the full stop of an answer
  const cy = H * 0.47;
  const pivot = { x: W * 0.6, y: -H * 0.55 };
  const L = cy - pivot.y;
  const answerFont = cur.kind === "a" && cur.lines[0].length > 6 ? 13 * u : 21 * u;
  const answerWidth = (text: string, size: number) => text.length * size * 0.56; // approx. width of the bold word
  const restX = (s: State) => {
    if (s.kind === "q") return W * 0.12;
    const size = s.lines[0].length > 6 ? 13 * u : 21 * u;
    return W / 2 + answerWidth(s.lines[0], size) / 2 + size * 0.025;
  };
  const yAt = (x: number) => pivot.y + L * Math.cos(Math.asin((x - pivot.x) / L));
  const x0 = restX(prev), x1 = restX(cur);
  const dotX = k === 0 ? x1 : x0 + (x1 - x0) * p;
  const ang = Math.asin((dotX - pivot.x) / L);
  const dotY = pivot.y + L * Math.cos(ang);
  // a slight overshoot wobble after landing
  const wob = k > 0 ? Math.sin((t - k * BEAT) * 14) * Math.exp(-(t - k * BEAT) * 6) * u * 0.6 * (t > k * BEAT ? 1 : 0) : 0;

  const movingRight = x1 > x0;
  const split = dotX; // the string erases one text and reveals the other as it passes
  const reveal = (st: State, side: "left" | "right") => (
    <TextBlock s={st} u={u} W={W} cy={yAt(restX(st))} clip={side === "left" ? `inset(0 ${W - split}px 0 0)` : `inset(0 0 0 ${split}px)`} answerFont={st.kind === "a" && st.lines[0].length > 6 ? 13 * u : 21 * u} />
  );
  const inSwing = k > 0 && p < 1;
  void answerFont;

  return (
    <AbsoluteFill style={{ background: BG }}>
      {/* soft vignette + faint glow under the dot */}
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${(dotX / W) * 100}% ${(cy / H) * 100}%, ${DOT}14 0%, transparent 35%), radial-gradient(ellipse at center, transparent 45%, #000 100%)` }} />
      {inSwing ? (
        <>{reveal(cur, movingRight ? "left" : "right")}{reveal(prev, movingRight ? "right" : "left")}</>
      ) : (
        <TextBlock s={cur} u={u} W={W} cy={yAt(restX(cur))} clip="none" answerFont={cur.kind === "a" && cur.lines[0].length > 6 ? 13 * u : 21 * u} />
      )}
      {/* string + dot */}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <line x1={pivot.x} y1={pivot.y} x2={dotX + wob} y2={dotY} stroke="#ffffffcc" strokeWidth={0.28 * u} />
        <circle cx={dotX + wob} cy={dotY} r={1.55 * u} fill={DOT} />
      </svg>
      <Footer u={u} H={H} t={t} />
      <Audio src={staticFile("pendulum.mp3")} />
    </AbsoluteFill>
  );
};

const TextBlock: React.FC<{ s: State; u: number; W: number; cy: number; clip: string; answerFont: number }> = ({ s, u, cy, clip, answerFont }) => {
  if (s.kind === "q") {
    return (
      <div style={{ position: "absolute", left: 0, right: 0, top: cy - 11 * u, textAlign: "center", fontFamily: FONT, fontWeight: 500, fontSize: 10.5 * u, lineHeight: 1.05, color: Q, letterSpacing: -0.3 * u, clipPath: clip }}>
        {s.lines.map((l) => <div key={l}>{l}</div>)}
      </div>
    );
  }
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: cy - answerFont * 0.74, textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: answerFont, lineHeight: 1, color: "#F4F6F5", letterSpacing: -0.04 * answerFont, clipPath: clip }}>
      {s.lines[0]}<span style={{ display: "inline-block", width: answerFont * 0.17 * 2 }} />
    </div>
  );
};

const Footer: React.FC<{ u: number; H: number; t: number }> = ({ u, H, t }) => {
  const end = interpolate(t, [11.2, 11.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: H * 0.62 + end * 2 * u, textAlign: "center", fontFamily: FONT }}>
      <div style={{ fontWeight: 800, fontSize: (4.2 + end * 1.2) * u, color: "#F4F6F5", letterSpacing: -0.1 * u }}>brandmint <span style={{ color: DOT }}>ai</span></div>
      <div style={{ marginTop: 1.8 * u, fontWeight: 500, fontSize: 1.9 * u, color: "#ffffff88", letterSpacing: 0.9 * u }}>POSTS · REELS · META ADS · AI AUTOMATION</div>
      <div style={{ marginTop: 3 * u, fontWeight: 500, fontSize: 2.6 * u, color: "#ffffffcc", opacity: end }}>Bengaluru · connect@brandmintai.io</div>
    </div>
  );
};
