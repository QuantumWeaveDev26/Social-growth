import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/caveat/600.css";
import "@fontsource/caveat/700.css";
import { Court, type CourtKind } from "./Courts";
import { SPORTS, type SportCfg } from "./sportsConfig";

/**
 * Targeted sports ad, editorial "Pinterest" look: cream paper, film grain, serif headlines, taped polaroids,
 * handwritten notes, muted earthy palette. Same timeline/VO slots as SportAd (32 s). 1080x1920 stage.
 */
const CREAM = "#F2ECE2", CARD = "#FBF8F3", INK = "#2A2520", MUTED = "#8E8376", TERRA = "#BF5F43", SAGE = "#6F8A67", BUTTER = "#F3E3B3", LINE = "#E4DBCD";
const SERIF = "'Instrument Serif', serif", HAND = "'Caveat', cursive", SANS = "'Plus Jakarta Sans', sans-serif";
const u = 10.8;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const FPS_P = 30;
export const DURATION_P = 32 * FPS_P;

const Clock = React.createContext(0);
const Cfg = React.createContext<SportCfg>(SPORTS.football);
const useCfg = () => React.useContext(Cfg);
const useT = () => React.useContext(Clock) / FPS_P;
const useSpr = (at: number, cfg = { damping: 16, stiffness: 140 }) => {
  const f = React.useContext(Clock);
  return spring({ frame: f - Math.round(at * FPS_P), fps: FPS_P, config: cfg });
};

/* ------------------------------------------------------------------ texture & primitives */
const Grain: React.FC = () => {
  const f = React.useContext(Clock);
  return (
    <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.16, mixBlendMode: "multiply", pointerEvents: "none" }}>
      <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={Math.floor(f / 2) % 6} /><feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.15  0 0 0 0.9 0" /></filter>
      <rect width="100%" height="100%" filter="url(#g)" />
    </svg>
  );
};
const Backdrop: React.FC = () => {
  const t = useT();
  return (
    <AbsoluteFill style={{ background: CREAM }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${30 + 10 * Math.sin(t * 0.3)}% 18%, #fff8ec 0%, transparent 55%), radial-gradient(circle at 85% 95%, #e8d6c0 0%, transparent 50%)` }} />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 ${30 * u}px #b9a68d55` }} />
    </AbsoluteFill>
  );
};

/** Aerial "photo" of the court: muted film colour, light leak, long soft shadow. */
const Photo: React.FC<{ kind: CourtKind; grey?: number; children?: React.ReactNode; style?: React.CSSProperties }> = ({ kind, grey = 0, children, style }) => {
  const t = useT();
  return (
    <div style={{ position: "relative", overflow: "hidden", background: "#cfc6b8", ...style }}>
      <div style={{ position: "absolute", inset: "-4%", transform: `scale(${1.04 + 0.02 * Math.sin(t * 0.4)})`, filter: `saturate(${0.55 - grey * 0.45}) sepia(${0.22 + grey * 0.1}) contrast(0.93) brightness(${1.05 - grey * 0.05})` }}>
        <Court kind={kind} style={{ width: "100%", height: "100%" }} />
      </div>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(128deg, transparent 52%, #1d140c22 52.2%, #1d140c14 74%, transparent 74.2%)" }} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 0% 0%, #ffcf9a55 0%, transparent 45%), linear-gradient(180deg, #ffffff18, transparent 40%)" }} />
      {children}
    </div>
  );
};
const Tape: React.FC<{ x: string; rot: number; w?: number; top?: number }> = ({ x, rot, w = 16, top = -2.2 }) => (
  <div style={{ position: "absolute", left: x, top: top * u, width: w * u, height: 4.4 * u, marginLeft: -w * u / 2, background: "#efe4cfd9", transform: `rotate(${rot}deg)`, boxShadow: `0 ${0.2 * u}px ${0.6 * u}px #0001`, zIndex: 3,
    maskImage: "linear-gradient(90deg, transparent 0, #000 4%, #000 96%, transparent 100%)" }} />
);
/** Polaroid that drops in and settles to a tilt. */
const Polaroid: React.FC<{ kind: CourtKind; at: number; w: number; rot: number; caption?: string; grey?: number; children?: React.ReactNode; style?: React.CSSProperties; h?: number }> = ({ kind, at, w, rot, caption, grey, children, style, h }) => {
  const s = useSpr(at, { damping: 14, stiffness: 120 });
  return (
    <div style={{ position: "relative", width: w * u, background: CARD, padding: `${1.6 * u}px ${1.6 * u}px ${caption ? 7.5 * u : 1.6 * u}px`, boxShadow: `0 ${1.6 * u}px ${4 * u}px #4a3a2a2e, 0 ${0.3 * u}px ${0.8 * u}px #4a3a2a22`,
      opacity: s, transform: `translateY(${(1 - s) * 18 * u}px) rotate(${rot + (1 - s) * rot * 2.5}deg) scale(${1.06 - 0.06 * s})`, ...style }}>
      <Tape x="50%" rot={-rot * 1.5 - 2} />
      <Photo kind={kind} grey={grey} style={{ width: "100%", height: (h ?? w * 1.18) * u }}>{children}</Photo>
      {caption && <div style={{ position: "absolute", left: 0, right: 0, bottom: 1.2 * u, textAlign: "center", fontFamily: HAND, fontWeight: 600, fontSize: (caption.length > 34 ? 3.7 : 4.6) * u, color: INK, whiteSpace: "nowrap" }}>{caption}</div>}
    </div>
  );
};
const Rise: React.FC<{ at: number; children: React.ReactNode; from?: number; style?: React.CSSProperties }> = ({ at, children, from = 3, style }) => {
  const s = useSpr(at, { damping: 20, stiffness: 120 });
  return <div style={{ opacity: s, transform: `translateY(${(1 - s) * from * u}px)`, filter: `blur(${(1 - s) * 0.8 * u}px)`, ...style }}>{children}</div>;
};
const Serif: React.FC<{ size: number; children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ size, children, color = INK, style }) =>
  <div style={{ fontFamily: SERIF, fontSize: size * u, lineHeight: 0.98, letterSpacing: -0.02 * size * u, color, textAlign: "center", ...style }}>{children}</div>;
const It: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = TERRA }) => <span style={{ fontStyle: "italic", color }}>{children}</span>;
const Label: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ children, color = MUTED, style }) =>
  <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 2.3 * u, letterSpacing: 0.55 * u, color, textTransform: "uppercase", ...style }}>{children}</div>;
const Hand: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 5.4, color = TERRA, style }) =>
  <div style={{ fontFamily: HAND, fontWeight: 700, fontSize: size * u, color, lineHeight: 1, ...style }}>{children}</div>;
/** Hand-drawn stroke that draws itself on. */
const Scribble: React.FC<{ d: string; at: number; dur?: number; color?: string; w?: number; vb: string; style?: React.CSSProperties }> = ({ d, at, dur = 0.5, color = TERRA, w = 3, vb, style }) => {
  const t = useT(); const k = ease(interpolate(t, [at, at + dur], [0, 1], clamp));
  return <svg viewBox={vb} style={{ position: "absolute", overflow: "visible", ...style }}><path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - k} /></svg>;
};
const Logo: React.FC<{ size?: number }> = ({ size = 5 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 0.4 * size * u }}>
    <Img src={staticFile("qw-logo.png")} style={{ height: 1.45 * size * u, width: "auto" }} />
    <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: size * u, letterSpacing: -0.03 * size * u, color: INK }}>Quantum Weave AI</div>
  </div>
);
const Paper: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ background: CARD, borderRadius: 0.6 * u, boxShadow: `0 ${0.8 * u}px ${2.4 * u}px #4a3a2a26`, padding: `${2.2 * u}px ${2.6 * u}px`, ...style }}>{children}</div>
);
const Stamp: React.FC<{ text: string; color: string; at: number; rot?: number }> = ({ text, color, at, rot = -6 }) => {
  const s = useSpr(at, { damping: 10, stiffness: 260 });
  return <span style={{ display: "inline-block", fontFamily: SANS, fontWeight: 800, fontSize: 1.9 * u, letterSpacing: 0.3 * u, color, border: `${0.3 * u}px solid ${color}`, borderRadius: 0.6 * u, padding: `${0.2 * u}px ${1 * u}px`,
    transform: `rotate(${rot}deg) scale(${0.4 + 0.6 * s})`, opacity: s }}>{text}</span>;
};

const who = (c: SportCfg) => { const w = c.vo[0].replace(/\.$/, "").split(" "); const n = w.length - 2; return [w.slice(0, n).join(" "), w.slice(n).join(" ")]; };

/* ------------------------------------------------------------------ 1. hook (0 – 2.9) */
const Hook: React.FC = () => {
  const c = useCfg(); const [sport, aud] = who(c);
  const caps = c.id === "boxcricket" || c.id === "pickleball" ? ["fri · 8 pm", "sun · 7 am", "the good court"] : ["evening batch", "weekend camp", "match day"];
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ position: "relative", width: "100%", height: 112 * u, marginTop: 8 * u }}>
        <Polaroid kind={c.court} at={0.05} w={44} rot={-7} caption={caps[0]} style={{ position: "absolute", left: 4 * u, top: 6 * u }} />
        <Polaroid kind={c.court} at={0.3} w={44} rot={6} caption={caps[1]} style={{ position: "absolute", right: 4 * u, top: 2 * u }} />
        <Polaroid kind={c.court} at={0.55} w={52} rot={-1.5} caption={caps[2]} style={{ position: "absolute", left: 24 * u, top: 34 * u }} />
      </div>
      <div style={{ position: "absolute", top: 126 * u, width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Rise at={1.0}><Label>for the ones who run</Label></Rise>
        <Rise at={1.45} style={{ marginTop: 2 * u }}><Serif size={17}><It>{sport}</It></Serif></Rise>
        <Rise at={1.87}><Serif size={14}>{aud}.</Serif></Rise>
        <Rise at={2.15} style={{ position: "relative", marginTop: 3 * u }}><Hand>this one’s for you ↓</Hand></Rise>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ 2. pain (2.9 – 6.55) */
const Sheet: React.FC<{ status: "empty" | "booked"; at: number; title: string; rows?: string[] }> = ({ status, at, title, rows = ["5 pm", "6 pm", "7 pm", "8 pm", "9 pm"] }) => (
  <Paper style={{ position: "absolute", left: "9%", right: "9%", top: "9%", padding: `${2 * u}px ${2.6 * u}px` }}>
    <Hand size={4} color={INK}>{title}</Hand>
    {rows.map((h, i) => (
      <div key={h} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: `${0.9 * u}px 0`, borderTop: `1px solid ${LINE}` }}>
        <span style={{ fontFamily: SERIF, fontSize: 3.6 * u, color: INK }}>{h}</span>
        <Stamp text={status === "empty" ? "EMPTY" : "BOOKED"} color={status === "empty" ? TERRA : SAGE} at={at + i * 0.12} rot={i % 2 ? -4 : 5} />
      </div>
    ))}
  </Paper>
);
const Pain: React.FC = () => {
  const c = useCfg(); const t = useT();
  const away = interpolate(t, [5.6, 6.5], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 11 * u }}>
      <Rise at={2.95}><Serif size={11}>{c.painA[0]}</Serif></Rise>
      <Rise at={3.6}><Serif size={15}><It>{c.painA[1]}</It></Serif></Rise>
      <div style={{ marginTop: 5 * u }}>
        <Polaroid kind={c.court} at={3.0} w={68} rot={-2} grey={0.6} h={76}><Sheet status="empty" at={3.9} title="this week" /></Polaroid>
      </div>
      <div style={{ position: "absolute", top: 138 * u, width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Rise at={4.86}><Serif size={7}>{c.painB[0]} <It>{c.painB[1]}</It></Serif></Rise>
        <div style={{ position: "relative", width: "100%", height: 26 * u, marginTop: 2 * u }}>
          {c.bubbles.map((m, i) => {
            const s = useSpr(5.0 + i * 0.18, { damping: 12, stiffness: 180 });
            return (
              <div key={m} style={{ position: "absolute", left: `${[4, 50, 24][i]}%`, top: [0, 2, 13][i] * u, opacity: s * (1 - away), transform: `translateX(${away * (i - 1) * 40 * u}px) rotate(${[-4, 3, -1][i] + away * 10}deg) scale(${0.7 + 0.3 * s})`,
                background: BUTTER, padding: `${1.6 * u}px ${2.4 * u}px`, boxShadow: `0 ${0.8 * u}px ${2 * u}px #4a3a2a2a`, fontFamily: HAND, fontWeight: 600, fontSize: 3.9 * u, color: INK, whiteSpace: "nowrap" }}>{m}</div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ 3. how (6.55 – 9.45) */
const How: React.FC = () => {
  const c = useCfg(); const t = useT();
  const warm = interpolate(t, [8.3, 9.1], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Rise at={6.6}><Hand size={7} color={MUTED}>here’s how</Hand></Rise>
      <Rise at={7.1} style={{ marginTop: 3 * u }}><Logo size={6} /></Rise>
      <Rise at={8.3} style={{ marginTop: 3 * u }}><Serif size={14}>fills your <It>{c.fills.replace("fills your ", "")}</It></Serif></Rise>
      <div style={{ display: "flex", marginTop: 7 * u }}>
        {[-8, 2, 9].map((r, i) => <Polaroid key={i} kind={c.court} at={7.3 + i * 0.12} w={32} rot={r} grey={warm} style={{ margin: `0 ${-2 * u}px` }} />)}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ 4. steps (9.45 – 23.72) */
type Step = { n: number; title: string; line: string; at: number; end: number };
const T0 = [9.45, 12.3, 14.35, 16.5, 18.8, 21.4, 23.72];
const steps = (c: SportCfg): Step[] => [
  { n: 1, title: c.s1title, line: c.s1line }, { n: 2, title: "We plan\nthe strategy", line: c.s2line }, { n: 3, title: "We create\nthe ads", line: "scroll-stopping ads around your courts" },
  { n: 4, title: "We run your\nMeta ads", line: c.s4line }, { n: 5, title: "Qualified enquiries\non WhatsApp", line: c.s5line }, { n: 6, title: c.s6title, line: c.s6line },
].map((s, i) => ({ ...s, at: T0[i], end: T0[i + 1] }));

const Overlay: React.FC<{ n: number; at: number }> = ({ n, at }) => {
  const c = useCfg(); const t = useT();
  if (n === 1) return (
    <Paper style={{ position: "absolute", left: "8%", right: "8%", top: "12%" }}>
      <Hand size={4.2} color={INK}>your {c.id === "boxcricket" ? "turf" : c.id === "pickleball" ? "club" : "academy"}</Hand>
      {c.rows.map((r, i) => {
        const s = useSpr(at + 0.6 + i * 0.28);
        return <div key={r} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: `${1 * u}px 0`, borderTop: `1px solid ${LINE}`, fontFamily: SERIF, fontSize: 3.7 * u, color: INK }}>{r}
          <span style={{ fontFamily: HAND, fontWeight: 700, fontSize: 4.4 * u, color: SAGE, opacity: s, transform: `scale(${s}) rotate(-8deg)` }}>✓</span></div>;
      })}
    </Paper>
  );
  if (n === 2) {
    const r = interpolate(t, [at + 0.3, at + 1.4], [0, 1], { ...clamp, easing: ease });
    return (
      <>
        {[1, 2].map((k) => <div key={k} style={{ position: "absolute", left: "50%", top: "62%", width: 26 * k * u * r, height: 26 * k * u * r, marginLeft: -13 * k * u * r, marginTop: -13 * k * u * r, borderRadius: "50%", border: `${0.35 * u}px dashed ${k === 1 ? CARD : CARD + "99"}` }} />)}
        <div style={{ position: "absolute", left: "50%", top: "62%", width: 3.4 * u, height: 3.4 * u, margin: -1.7 * u, borderRadius: "50%", background: TERRA, border: `${0.5 * u}px solid ${CARD}` }} />
        <div style={{ position: "absolute", left: "7%", right: "7%", top: "7%", display: "flex", flexDirection: "column", gap: 1.6 * u, alignItems: "flex-start" }}>
          {c.chips.map((x, i) => { const s = useSpr(at + 0.5 + i * 0.25, { damping: 13, stiffness: 180 });
            return <div key={x} style={{ position: "relative", background: CARD, padding: `${1.2 * u}px ${2.4 * u}px`, fontFamily: SANS, fontWeight: 700, fontSize: 2.8 * u, color: INK, boxShadow: `0 ${0.6 * u}px ${1.6 * u}px #0002`, transform: `rotate(${[-2, 1.5, -1][i]}deg) scale(${s})`, opacity: s, marginLeft: [0, 6, 2][i] * u }}>{x}</div>; })}
        </div>
      </>
    );
  }
  if (n === 3) {
    const s = useSpr(at + 0.4, { damping: 16, stiffness: 130 });
    return (
      <div style={{ position: "absolute", left: "50%", top: "7%", width: 42 * u, marginLeft: -21 * u, background: CARD, borderRadius: 1.4 * u, padding: 1.4 * u, boxShadow: `0 ${1.4 * u}px ${4 * u}px #0004`, transform: `translateY(${(1 - s) * 20 * u}px) rotate(${2 - s * 4}deg)`, opacity: s }}>
        <div style={{ display: "flex", alignItems: "center", gap: u, padding: u }}><div style={{ width: 3.6 * u, height: 3.6 * u, borderRadius: "50%", background: `linear-gradient(135deg, ${TERRA}, ${BUTTER})` }} /><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 2 * u, color: INK }}>Your {c.id === "boxcricket" ? "Turf" : c.id === "pickleball" ? "Club" : "Academy"}<div style={{ fontWeight: 500, color: MUTED, fontSize: 1.6 * u }}>Sponsored</div></div></div>
        <Photo kind={c.court} style={{ height: 30 * u, borderRadius: 0.6 * u }}>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 1.8 * u, background: "linear-gradient(transparent 35%, #2a1d12bb)" }}>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 4.6 * u, color: "#fff", lineHeight: 1 }}>{c.ad.title}</div>
            <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 1.8 * u, color: "#fffd", marginTop: 0.6 * u }}>{c.ad.sub}</div>
          </div>
        </Photo>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: `${1.2 * u}px ${0.4 * u}px 0` }}>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 1.9 * u, color: MUTED }}>{c.ad.cta}</div>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 2 * u, color: CARD, background: INK, padding: `${0.8 * u}px ${2 * u}px`, borderRadius: 4 * u }}>Send message</div>
        </div>
      </div>
    );
  }
  if (n === 4) {
    const g = interpolate(t, [at + 0.4, at + 2], [0, 1], { ...clamp, easing: ease });
    return (
      <>
        <div style={{ position: "absolute", left: "7%", top: "7%", display: "flex", gap: 1.2 * u }}>
          {["● live", "Facebook", "Instagram"].map((x, i) => { const s = useSpr(at + 0.3 + i * 0.15);
            return <div key={x} style={{ background: CARD, padding: `${1 * u}px ${2 * u}px`, borderRadius: 4 * u, fontFamily: SANS, fontWeight: 700, fontSize: 2.4 * u, color: i ? INK : TERRA, transform: `scale(${s})`, opacity: s, boxShadow: `0 ${0.5 * u}px ${1.4 * u}px #0002` }}>{x}</div>; })}
        </div>
        <Paper style={{ position: "absolute", left: "8%", right: "8%", bottom: "8%", height: 34 * u, display: "flex", alignItems: "flex-end", gap: 1.4 * u }}>
          <Hand size={3.8} color={INK} style={{ position: "absolute", top: 1.6 * u, left: 2.6 * u }}>{c.reach.toLowerCase()}</Hand>
          {[0.3, 0.42, 0.38, 0.55, 0.68, 0.82, 1].map((h, i) => <div key={i} style={{ flex: 1, height: `${h * 66 * g}%`, background: i === 6 ? TERRA : `${SAGE}aa`, borderRadius: `${0.8 * u}px ${0.8 * u}px 0 0` }} />)}
        </Paper>
      </>
    );
  }
  if (n === 5) return (
    <div style={{ position: "absolute", left: "5%", right: "5%", top: "5%", background: "#ECE5D8", borderRadius: 1.4 * u, overflow: "hidden", boxShadow: `0 ${u}px ${3.4 * u}px #0004` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 1.4 * u, background: "#4F7262", color: "#fff", padding: `${1.5 * u}px ${2 * u}px`, fontFamily: SANS }}>
        <div style={{ width: 4 * u, height: 4 * u, borderRadius: "50%", background: "#ffffff33", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 2 * u }}>Y</div>
        <div><div style={{ fontWeight: 800, fontSize: 2.4 * u }}>Your {c.id === "boxcricket" ? "Turf" : c.id === "pickleball" ? "Club" : "Academy"}</div><div style={{ fontWeight: 500, fontSize: 1.7 * u, opacity: 0.8 }}>WhatsApp · new enquiries</div></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 1.6 * u, padding: 2 * u }}>
        {c.msgs.map((m, i) => { const s = useSpr(at + 0.5 + i * 0.4); const q = useSpr(at + 0.9 + i * 0.4, { damping: 11, stiffness: 220 });
          return (
            <div key={m} style={{ alignSelf: "flex-start", maxWidth: "90%", opacity: s, transform: `translateY(${(1 - s) * 4 * u}px)` }}>
              <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 2.8 * u, color: INK, background: CARD, borderRadius: `${0.5 * u}px ${2 * u}px ${2 * u}px ${2 * u}px`, padding: `${1.2 * u}px ${2 * u}px`, boxShadow: `0 ${0.3 * u}px ${0.8 * u}px #0002` }}>
                {m}<span style={{ marginLeft: 1.2 * u, fontSize: 1.6 * u, color: MUTED }}>{["6:42 pm", "6:44 pm", "6:51 pm"][i]}</span></div>
              <div style={{ marginTop: 0.6 * u, transform: `scale(${q}) rotate(-3deg)`, transformOrigin: "left", display: "inline-block", fontFamily: HAND, fontWeight: 700, fontSize: 3.4 * u, color: SAGE }}>qualified ✓</div>
            </div>
          ); })}
      </div>
    </div>
  );
  return (
    <>
      <Sheet status="booked" at={at + 0.5} title={c.s6board.toLowerCase().replace("’", "'")} rows={["mon 6 pm", "wed 7 pm", "fri 6 pm", "sat 8 am", "sun 9 am"]} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: "7%", display: "flex", justifyContent: "center" }}>
        <Rise at={at + 1.3}><div style={{ background: CARD, padding: `${1.4 * u}px ${3 * u}px`, fontFamily: SANS, fontWeight: 800, fontSize: 3 * u, color: SAGE, boxShadow: `0 ${0.8 * u}px ${2 * u}px #0002`, transform: "rotate(-2deg)" }}>✓ {c.done}</div></Rise>
      </div>
    </>
  );
};

const StepScene: React.FC<{ s: Step; all: Step[] }> = ({ s, all }) => {
  const c = useCfg(); const t = useT();
  const prog = interpolate(t, [T0[0], 23.5], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ position: "absolute", top: 7 * u, left: 8 * u, right: 8 * u, display: "flex", alignItems: "center", gap: 2 * u }}>
        <Label color={INK}>{String(s.n).padStart(2, "0")} / 06</Label>
        <div style={{ flex: 1, height: 0.25 * u, background: LINE, position: "relative" }}><div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${prog * 100}%`, background: TERRA }} /></div>
        <Label>{all[5].n === 6 ? (c.s6short.toLowerCase() === "bookings" ? "bookings" : "admissions") : ""}</Label>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 2.6 * u, marginTop: 17 * u, width: 86 * u }}>
        <Rise at={s.at} from={2}><div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 20 * u, lineHeight: 0.8, color: TERRA }}>{String(s.n).padStart(2, "0")}</div></Rise>
        <Rise at={s.at + 0.2} from={2}><div style={{ fontFamily: SERIF, fontSize: (s.title.length > 20 ? 6.6 : 8) * u, lineHeight: 0.95, color: INK, whiteSpace: "pre-line", letterSpacing: -0.15 * u }}>{s.title}</div></Rise>
      </div>
      <div style={{ marginTop: 7 * u }}>
        <Polaroid kind={c.court} at={s.at + 0.05} w={74} h={96} rot={s.n % 2 ? -1.8 : 1.8} caption={s.line.toLowerCase()}><Overlay n={s.n} at={s.at} /></Polaroid>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ 5. before / after (23.72 – 27.45) */
const BeforeAfter: React.FC = () => {
  const c = useCfg(); const t = useT();
  const after = interpolate(t, [25.8, 26.3], [0, 1], { ...clamp, easing: ease });
  const Mini: React.FC<{ status: "empty" | "booked"; at: number }> = ({ status, at }) => (
    <div style={{ position: "absolute", inset: "7%", display: "flex", flexDirection: "column", gap: 1 * u }}>
      {["6 pm", "7 pm", "8 pm", "9 pm"].map((h, i) => (
        <div key={h} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: CARD + "f0", padding: `${0.8 * u}px ${1.4 * u}px` }}>
          <span style={{ fontFamily: SERIF, fontSize: 2.8 * u, color: INK }}>{h}</span><Stamp text={status === "empty" ? "EMPTY" : "BOOKED"} color={status === "empty" ? TERRA : SAGE} at={at + 0.2 + i * 0.1} />
        </div>
      ))}
    </div>
  );
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", gap: 3 * u, alignItems: "flex-start" }}>
        <div style={{ opacity: 1 - after * 0.45, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 * u }}>
          <Rise at={23.78}><Serif size={11}><It color={MUTED}>before</It></Serif></Rise>
          <Polaroid kind={c.court} at={23.8} w={44} rot={-4} grey={0.9} caption="empty slots"><Mini status="empty" at={23.8} /></Polaroid>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 * u, marginTop: 6 * u, position: "relative" }}>
          <Rise at={25.87}><Serif size={11}><It color={SAGE}>after</It></Serif></Rise>
          <Polaroid kind={c.court} at={25.9} w={44} rot={3} caption={c.afterLabel.toLowerCase()}><Mini status="booked" at={25.9} /></Polaroid>
          <Scribble vb="0 0 100 60" at={26.6} dur={0.6} color={TERRA} w={2.2} d="M 12 30 C 10 8, 85 2, 92 26 C 98 50, 20 60, 8 38 C 4 28, 30 10, 60 12" style={{ width: 52 * u, height: 32 * u, left: -6 * u, bottom: -14 * u }} />
          <Rise at={26.8} style={{ position: "absolute", bottom: -12 * u, right: -4 * u }}><Hand size={5.2}>fully booked!</Hand></Rise>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ 6. CTA (27.45 – 32) */
const Cta: React.FC = () => {
  const c = useCfg(); const t = useT();
  const pulse = t > 30.2 ? 1 + 0.03 * Math.max(0, Math.sin((t - 30.2) * 5)) : 1;
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <div style={{ display: "flex", marginTop: 14 * u }}>
        {[-9, 0, 8].map((r, i) => <Polaroid key={i} kind={c.court} at={27.5 + i * 0.12} w={34} rot={r} style={{ margin: `${i === 1 ? -3 * u : 0}px ${-2 * u}px 0` }} />)}
      </div>
      <div style={{ position: "absolute", top: 92 * u, width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Rise at={27.55}><Serif size={10}>Turn your ads into</Serif></Rise>
        <Rise at={28.6}><Serif size={17}><It>{c.ctaWord}</It></Serif></Rise>
        <Rise at={29.1} style={{ marginTop: 4 * u }}><Logo size={4.6} /></Rise>
        <Rise at={29.6} style={{ marginTop: 5 * u }}>
          <div style={{ transform: `scale(${pulse})`, fontFamily: SANS, fontWeight: 800, fontSize: 5.4 * u, color: CARD, background: INK, padding: `${2.4 * u}px ${7 * u}px`, borderRadius: 8 * u, boxShadow: `0 ${1.2 * u}px ${3.6 * u}px #2a252044` }}>Book a demo →</div>
        </Rise>
        <Rise at={30.4} style={{ marginTop: 3.4 * u }}><Hand size={5}>let’s fill your {c.id === "boxcricket" ? "turf" : "courts"} ✦</Hand></Rise>
      </div>
    </AbsoluteFill>
  );
};

/** Scene wrapper: soft fade + slight drift in and out. */
const Scene: React.FC<{ a: number; b: number; children: React.ReactNode }> = ({ a, b, children }) => {
  const t = useT();
  const o = interpolate(t, [a, a + 0.18, b - 0.12, b], [0, 1, 1, 0], clamp);
  return <Sequence from={Math.round(a * FPS_P)} durationInFrames={Math.round((b - a) * FPS_P)}><AbsoluteFill style={{ opacity: o, transform: `scale(${1 + (1 - o) * 0.02})` }}>{children}</AbsoluteFill></Sequence>;
};

const Stage: React.FC = () => {
  const all = steps(useCfg());
  return (
    <AbsoluteFill>
      <Backdrop />
      <Scene a={0} b={2.9}><Hook /></Scene>
      <Scene a={2.9} b={6.55}><Pain /></Scene>
      <Scene a={6.55} b={9.45}><How /></Scene>
      {all.map((s) => <Scene key={s.n} a={s.at} b={s.end}><StepScene s={s} all={all} /></Scene>)}
      <Scene a={23.72} b={27.45}><BeforeAfter /></Scene>
      <Scene a={27.45} b={32}><Cta /></Scene>
      <Grain />
    </AbsoluteFill>
  );
};

export const SportPin: React.FC<{ sport: string; audio?: string }> = ({ sport, audio }) => {
  const frame = useCurrentFrame(); const { width, height } = useVideoConfig();
  const k = Math.min(width / 1080, height / 1920);
  return (
    <Cfg.Provider value={SPORTS[sport]}><Clock.Provider value={frame}>
      <AbsoluteFill style={{ background: CREAM, alignItems: "center", justifyContent: "center" }}>
        {height / width < 1.5 && <><Backdrop /><Grain /></>}
        <div style={{ position: "relative", width: 1080, height: 1920, transform: `scale(${k})`, flex: "none", overflow: "hidden" }}><Stage /></div>
      </AbsoluteFill>
      {audio ? <Audio src={staticFile(audio)} /> : null}
    </Clock.Provider></Cfg.Provider>
  );
};
