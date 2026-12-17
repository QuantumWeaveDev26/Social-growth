import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import { Court, type CourtKind } from "./Courts";
import { SPORTS, type SportCfg } from "./sportsConfig";
import { Gear, HeroGear } from "./Gear";
const Cfg = React.createContext<SportCfg>(SPORTS.football);
const useCfg = () => React.useContext(Cfg);
const six = (k: CourtKind) => [0, 1, 2, 3, 4, 5].map(() => k);

/**
 * Sports academy ad (white background, urgency): court flash → pain → Quantum Weave AI → six steps (a court in every
 * scene) → before / after → call to action. Designed on a 1080x1920 stage; the 4:5 version scales the stage to fit.
 */
const RED = "#E0262B", MINT = "#18AFA6", BLUE = "#2A63C6", INK = "#121614", GREY = "#8A918E", PAPER = "#F6F7F6";
const FONT = "'Plus Jakarta Sans', sans-serif";
const u = 10.8; // 1% of the 1080px stage width
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const FPS_SA = 30;
const FPS_S = FPS_SA;
export const DURATION_SA = 32 * FPS_S;

const Clock = React.createContext(0);
const useT = () => React.useContext(Clock) / FPS_S;
const useSpring = (at: number, cfg = { damping: 15, stiffness: 160 }) => {
  const f = React.useContext(Clock);
  return spring({ frame: f - Math.round(at * FPS_S), fps: FPS_S, config: cfg });
};
const Pop: React.FC<{ at: number; children: React.ReactNode; from?: number; style?: React.CSSProperties }> = ({ at, children, from = 40, style }) => {
  const s = useSpring(at);
  return <div style={{ opacity: s, transform: `translateY(${(1 - s) * from}px) scale(${0.94 + 0.06 * s})`, ...style }}>{children}</div>;
};
const H1: React.FC<{ children: React.ReactNode; color?: string; size?: number }> = ({ children, color = INK, size = 9 }) =>
  <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size * u, lineHeight: 1.02, letterSpacing: -0.035 * size * u, color, textAlign: "center" }}>{children}</div>;

const Paper: React.FC = () => {
  const t = useT();
  return (
    <AbsoluteFill style={{ background: "#fff" }}>
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(#0000000a 1px, transparent 1px), linear-gradient(90deg, #0000000a 1px, transparent 1px)", backgroundSize: "90px 90px", backgroundPosition: `0 ${(t * 24) % 90}px` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${50 + 30 * Math.sin(t * 0.4)}% ${15 + 8 * Math.cos(t * 0.5)}%, ${MINT}12 0%, transparent 45%), radial-gradient(circle at 80% 90%, ${RED}0c 0%, transparent 40%)` }} />
    </AbsoluteFill>
  );
};

/** A court as a rounded card that settles in with a slight 3D tilt. */
const CourtCard: React.FC<{ kind: CourtKind; at: number; w?: number; dim?: number; children?: React.ReactNode; tilt?: number }> = ({ kind, at, w = 62, dim = 0, children, tilt = 14 }) => {
  const s = useSpring(at, { damping: 18, stiffness: 120 }); const t = useT();
  return (
    <div style={{ position: "relative", width: w * u, height: w * 1.6 * u, opacity: s, transform: `perspective(${180 * u}px) rotateX(${tilt * (1 - s) + 6}deg) translateY(${(1 - s) * 30 * u / 3}px) rotateZ(${Math.sin(t * 0.8) * 0.4}deg)`,
      borderRadius: 3.2 * u, overflow: "hidden", boxShadow: `0 ${2.4 * u}px ${6 * u}px #10201a33, 0 0 0 ${0.6 * u}px #fff` }}>
      <Court kind={kind} dim={dim} style={{ width: "100%", height: "100%" }} />
      {children}
    </div>
  );
};

/* ---------------------------------------------------------------- 0. court flash */
const Flash: React.FC = () => {
  const t = useT();
  const i = Math.min(5, Math.floor(t / 0.23));
  const local = t - i * 0.23;
  const z = 1.12 - local * 0.4;
  const c = useCfg(); const k = c.court;
  const zz = [1.0, 1.22, 1.08, 1.3, 1.14, 1.0][i], oy = [0, -5, 4, -7, 2, 0][i];
  return (
    <AbsoluteFill style={{ background: "#fff" }}>
      <AbsoluteFill style={{ transform: `scale(${z * zz}) translateY(${oy}%)` }}><Court kind={k} style={{ width: "100%", height: "100%" }} /><Gear kind={k} t={t + 0.3} yA={58} yB={116} s={1.1} /></AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 18 * u }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 9.5 * u, color: "#fff", letterSpacing: 0.4 * u, textShadow: `0 ${0.6 * u}px ${2 * u}px #0008`, background: "#0000002e", padding: `${1 * u}px ${4 * u}px`, borderRadius: 2 * u }}>{c.label}</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#fff", opacity: interpolate(local, [0, 0.05], [0.55, 0], clamp) }} />
    </AbsoluteFill>
  );
};

/** 4:5 only: full-bleed court behind the opening so there are no white side bars. */
const WideFlash: React.FC = () => {
  const t = useT(); const c = useCfg();
  return <AbsoluteFill style={{ overflow: "hidden" }}><div style={{ position: "absolute", inset: "-30% -5%", transform: `scale(${1.15 - t * 0.08})` }}><Court kind={c.court} style={{ width: "100%", height: "100%" }} /></div></AbsoluteFill>;
};

/* ---------------------------------------------------------------- 1. callout */
const Owners: React.FC = () => {
  const t = useT(); const c = useCfg();
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 2.4 * u, transform: `rotate(-8deg) scale(${1 + (t - 1.4) * 0.04})`, opacity: 0.95 }}>
        {six(c.court).map((k, i) => {
          const s = useSpring(1.4 + i * 0.05, { damping: 16, stiffness: 180 });
          return <div key={i} style={{ width: 26 * u, height: 41.6 * u, borderRadius: 2 * u, overflow: "hidden", position: "relative", transform: `scale(${s})`, boxShadow: `0 ${u}px ${3 * u}px #0002` }}><Court kind={k} style={{ width: "100%", height: "100%" }} /><Gear kind={k} t={t + i * 0.37} /></div>;
        })}
      </div>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", background: "#ffffffb0" }}>
        <Pop at={1.45}><div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 6.4 * u, color: "#fff", background: RED, padding: `${1.8 * u}px ${5 * u}px`, borderRadius: 6 * u, letterSpacing: 0.25 * u, boxShadow: `0 ${u}px ${4 * u}px ${RED}66` }}>{c.badge}</div></Pop>
        <Pop at={1.87} style={{ marginTop: 2 * u }}><H1 size={c.owners.length > 8 ? 11 : 13}>{c.owners}</H1></Pop>
        <div style={{ position: "absolute", top: "8%" }}><HeroGear kind={c.court} t={t} enter={interpolate(t, [1.45, 1.9], [0, 1], clamp)} size={50 * u} /></div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 2. pain */
const Tag: React.FC<{ text: string; color: string; at: number; style?: React.CSSProperties }> = ({ text, color, at, style }) => {
  const s = useSpring(at, { damping: 12, stiffness: 200 });
  return <span style={{ display: "inline-block", fontFamily: FONT, fontWeight: 800, fontSize: 2.6 * u, color: "#fff", background: color, padding: `${0.5 * u}px ${1.6 * u}px`, borderRadius: 2 * u, letterSpacing: 0.15 * u, transform: `scale(${s})`, ...style }}>{text}</span>;
};
const SlotBoard: React.FC<{ status: "empty" | "booked"; at: number; title?: string; hours?: string[] }> = ({ status, at, title = "PEAK HOURS", hours = ["5 PM", "6 PM", "7 PM", "8 PM", "9 PM"] }) => (
  <div style={{ position: "absolute", left: "8%", right: "8%", top: "12%", background: "#ffffffee", borderRadius: 2.6 * u, padding: `${2.4 * u}px ${3 * u}px`, boxShadow: `0 ${u}px ${4 * u}px #0003` }}>
    <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 2.6 * u, color: GREY, letterSpacing: 0.3 * u }}>{title}</div>
    {hours.map((h, i) => (
      <div key={h} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: `${1.1 * u}px 0`, borderTop: i ? "1px solid #eee" : "none" }}>
        <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 3.2 * u, color: INK }}>{h}</span>
        <Tag text={status === "empty" ? "EMPTY" : "BOOKED"} color={status === "empty" ? RED : MINT} at={at + i * 0.12} />
      </div>
    ))}
  </div>
);

const Pain: React.FC = () => {
  const t = useT(); const c = useCfg();
  const away = interpolate(t, [5.3, 6.4], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const pulse = 1 + 0.06 * Math.max(0, Math.sin(t * 9));
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 11 * u }}>
      <Pop at={2.95}><H1 size={8}>{c.painA[0]}</H1></Pop>
      <Pop at={3.61}><H1 size={11} color={RED}>{c.painA[1]}</H1></Pop>
      <div style={{ marginTop: 5 * u, transform: `scale(${0.98 + 0.02 * pulse})` }}>
        <CourtCard kind={c.court} at={3.0} w={56} dim={0.15}><Gear kind={c.court} t={t} mode="idle" yB={130} /><SlotBoard status="empty" at={3.9} /></CourtCard>
      </div>
      {/* parents leaving */}
      <AbsoluteFill style={{ top: "72%", alignItems: "center" }}>
        <Pop at={4.86}><H1 size={6} color={INK}>{c.painB[0]} <span style={{ color: RED }}>{c.painB[1]}</span></H1></Pop>
        <div style={{ position: "relative", width: "100%", height: 20 * u, marginTop: 2 * u }}>
          {c.bubbles.map((m, i) => {
            const s = useSpring(5.0 + i * 0.2);
            return (
              <div key={m} style={{ position: "absolute", left: `${12 + i * 8}%`, top: i * 6.2 * u, opacity: s * (1 - away), transform: `translateX(${away * 70 * u}px) rotate(${away * 6}deg)`,
                fontFamily: FONT, fontWeight: 700, fontSize: 3.2 * u, color: INK, background: PAPER, border: `1px solid #e4e7e5`, borderRadius: 3 * u, padding: `${1.2 * u}px ${2.6 * u}px`, boxShadow: `0 ${0.6 * u}px ${2 * u}px #0001` }}>
                {m} <span style={{ color: RED }}>→</span>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 3. how */
/** Quantum Weave AI logo (the QW mark) with the name. */
const Logo: React.FC<{ size?: number }> = ({ size = 9 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 0.35 * size * u }}>
    <Img src={staticFile("qw-logo.png")} style={{ height: 1.5 * size * u, width: "auto" }} />
    <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size * u, letterSpacing: -0.03 * size * u, lineHeight: 1, background: `linear-gradient(90deg, ${BLUE}, ${MINT})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
      Quantum Weave <span>AI</span>
    </div>
  </div>
);
const How: React.FC = () => {
  const t = useT();
  const fill = interpolate(t, [8.35, 9.1], [1, 0], clamp); const c = useCfg();
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 3 * u }}>
      <Pop at={6.6}><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 5 * u, color: GREY }}>Here’s how</div></Pop>
      <Pop at={7.14}><Logo size={7.6} /></Pop>
      <Pop at={8.35}><H1 size={9}>fills your <span style={{ color: MINT }}>{c.fills.replace("fills your ", "")}</span></H1></Pop>
      <div style={{ display: "flex", gap: 1.6 * u, marginTop: 4 * u }}>
        {six(c.court).map((k, i) => {
          const s = useSpring(7.4 + i * 0.07);
          return <div key={i} style={{ width: 13 * u, height: 20.8 * u, borderRadius: 1.6 * u, overflow: "hidden", transform: `translateY(${(1 - s) * 6 * u}px)`, opacity: s, filter: `grayscale(${fill})`, boxShadow: `0 ${0.8 * u}px ${2 * u}px #0002` }}><Court kind={k} style={{ width: "100%", height: "100%" }} /></div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 4. six steps */
type Step = { n: number; short: string; title: string; court: CourtKind; at: number; end: number; line: string };
const T0 = [9.45, 12.3, 14.35, 16.5, 18.8, 21.4, 23.72];
const makeSteps = (c: SportCfg): Step[] => [
  { n: 1, line: c.s1line, short: "Understand", title: c.s1title, court: c.court, at: T0[0], end: T0[1] },
  { n: 2, line: c.s2line, short: "Plan", title: "We plan\nthe strategy", court: c.court, at: T0[1], end: T0[2] },
  { n: 3, line: "Scroll-stopping ads, built around your courts", short: "Create", title: "We create\nthe ads", court: c.court, at: T0[2], end: T0[3] },
  { n: 4, line: c.s4line, short: "Run", title: "We run your\nMeta ads", court: c.court, at: T0[3], end: T0[4] },
  { n: 5, line: c.s5line, short: "Enquiries", title: "Qualified enquiries\non WhatsApp", court: c.court, at: T0[4], end: T0[5] },
  { n: 6, line: c.s6line, short: c.s6short, title: c.s6title, court: c.court, at: T0[5], end: T0[6] },
];

const Tracker: React.FC<{ current: number }> = ({ current }) => {
  const t = useT(); const STEPS = makeSteps(useCfg());
  return (
    <div style={{ position: "absolute", top: 7 * u, left: 6 * u, right: 6 * u, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div style={{ position: "absolute", top: 2.1 * u, left: 3 * u, right: 3 * u, height: 0.5 * u, background: "#e6e9e7", borderRadius: u }} />
      <div style={{ position: "absolute", top: 2.1 * u, left: 3 * u, height: 0.5 * u, background: MINT, borderRadius: u, width: `${interpolate(t, [9.45, 23.5], [0, 100], clamp) * 0.94}%` }} />
      {STEPS.map((s) => {
        const done = s.n < current, on = s.n === current;
        return (
          <div key={s.n} style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", width: 14 * u }}>
            <div style={{ width: (on ? 5 : 4.6) * u, height: (on ? 5 : 4.6) * u, borderRadius: "50%", display: "grid", placeItems: "center", fontFamily: FONT, fontWeight: 800, fontSize: 2.3 * u,
              background: on ? INK : done ? MINT : "#fff", color: on || done ? "#fff" : GREY, border: `${0.35 * u}px solid ${on ? INK : done ? MINT : "#dfe3e1"}`, transform: `scale(${on ? 1.1 : 1})` }}>{done ? "✓" : s.n}</div>
            <div style={{ marginTop: 1 * u, fontFamily: FONT, fontWeight: on ? 800 : 600, fontSize: 1.9 * u, color: on ? INK : GREY }}>{s.short}</div>
          </div>
        );
      })}
    </div>
  );
};

const Chip: React.FC<{ at: number; children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ at, children, color = INK, style }) => {
  const s = useSpring(at, { damping: 13, stiffness: 190 });
  return <div style={{ display: "inline-flex", alignItems: "center", gap: 1.2 * u, fontFamily: FONT, fontWeight: 700, fontSize: 3 * u, color, background: "#fff", borderRadius: 3 * u, padding: `${1.1 * u}px ${2.4 * u}px`, boxShadow: `0 ${0.8 * u}px ${2.6 * u}px #0002`, transform: `scale(${s})`, opacity: s, whiteSpace: "nowrap", ...style }}>{children}</div>;
};
const Check = () => <span style={{ color: MINT, fontWeight: 800 }}>✓</span>;

const Overlay: React.FC<{ n: number; at: number }> = ({ n, at }) => {
  const t = useT(); const c = useCfg();
  if (n === 1) return (
    <div style={{ position: "absolute", left: "9%", right: "9%", top: "20%", background: "#fffffff2", borderRadius: 2.6 * u, padding: `${2.6 * u}px ${3 * u}px`, boxShadow: `0 ${u}px ${4 * u}px #0003` }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 2.6 * u, color: GREY, letterSpacing: 0.3 * u }}>YOUR ACADEMY</div>
      {c.rows.map((r, i) => {
        const s = useSpring(at + 0.6 + i * 0.3);
        return <div key={r} style={{ display: "flex", justifyContent: "space-between", padding: `${1.1 * u}px 0`, borderTop: i ? "1px solid #eee" : "none", fontFamily: FONT, fontWeight: 700, fontSize: 3.2 * u, color: INK }}>{r}<span style={{ opacity: s, transform: `scale(${s})`, color: MINT, fontWeight: 800 }}>✓</span></div>;
      })}
    </div>
  );
  if (n === 2) {
    const r = interpolate(t, [at + 0.3, at + 1.4], [0, 1], { ...clamp, easing: ease });
    return (
      <>
        {[1, 2, 3].map((k) => <div key={k} style={{ position: "absolute", left: "50%", top: "50%", width: 18 * k * u * r, height: 18 * k * u * r, marginLeft: -9 * k * u * r, marginTop: -9 * k * u * r, borderRadius: "50%", border: `${0.4 * u}px solid #ffffff${k === 1 ? "ee" : "88"}`, background: k === 1 ? `${RED}33` : "transparent" }} />)}
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 4 * u, height: 4 * u, marginLeft: -2 * u, marginTop: -2 * u, borderRadius: "50%", background: RED, border: `${0.6 * u}px solid #fff` }} />
        <div style={{ position: "absolute", left: "6%", right: "6%", top: "8%", display: "flex", flexDirection: "column", gap: 1.4 * u, alignItems: "flex-start" }}>
          {c.chips.map((x, i) => <Chip key={x} at={at + 0.5 + i * 0.25}>{x}</Chip>)}
        </div>
      </>
    );
  }
  if (n === 3) {
    const s = useSpring(at + 0.4, { damping: 16, stiffness: 140 });
    return (
      <div style={{ position: "absolute", left: "50%", top: "10%", width: 40 * u, marginLeft: -20 * u, background: "#fff", borderRadius: 3.4 * u, padding: 1.6 * u, boxShadow: `0 ${1.6 * u}px ${5 * u}px #0004`, transform: `translateY(${(1 - s) * 20 * u}px) rotate(${(1 - s) * -6}deg)`, opacity: s }}>
        <div style={{ display: "flex", alignItems: "center", gap: u, padding: u }}><div style={{ width: 4 * u, height: 4 * u, borderRadius: "50%", background: INK }} /><div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 2.2 * u }}>Your Academy<div style={{ fontWeight: 500, color: GREY, fontSize: 1.7 * u }}>Sponsored</div></div></div>
        <div style={{ position: "relative", height: 30 * u, borderRadius: 1.6 * u, overflow: "hidden" }}>
          <Court kind={c.court} style={{ width: "100%", height: "100%" }} />
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 1.6 * u, background: "linear-gradient(transparent 40%, #000a)" }}>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 3.6 * u, color: "#fff", lineHeight: 1.05 }}>{c.ad.title}</div>
            <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 2 * u, color: "#fffc" }}>{c.ad.sub}</div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: `${1.2 * u}px ${0.6 * u}px 0` }}>
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 2 * u, color: GREY }}>{c.ad.cta}</div>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 2.2 * u, color: "#fff", background: MINT, padding: `${0.8 * u}px ${2 * u}px`, borderRadius: 1.2 * u }}>Send message</div>
        </div>
      </div>
    );
  }
  if (n === 4) {
    const grow = interpolate(t, [at + 0.4, at + 2], [0, 1], { ...clamp, easing: ease });
    return (
      <>
        <div style={{ position: "absolute", left: "8%", top: "8%", display: "flex", gap: 1.4 * u }}>
          <Chip at={at + 0.3} color={RED}><span style={{ width: 1.6 * u, height: 1.6 * u, borderRadius: "50%", background: RED, opacity: 0.5 + 0.5 * Math.abs(Math.sin(t * 6)) }} />LIVE</Chip>
          <Chip at={at + 0.5}>Facebook</Chip><Chip at={at + 0.65}>Instagram</Chip>
        </div>
        <div style={{ position: "absolute", left: "10%", right: "10%", bottom: "12%", height: 34 * u, background: "#ffffffee", borderRadius: 2.6 * u, padding: 2.4 * u, display: "flex", alignItems: "flex-end", gap: 1.6 * u, boxShadow: `0 ${u}px ${4 * u}px #0003` }}>
          <div style={{ position: "absolute", top: 1.8 * u, left: 2.4 * u, fontFamily: FONT, fontWeight: 800, fontSize: 2.4 * u, color: GREY, letterSpacing: 0.3 * u }}>{c.reach}</div>
          {[0.3, 0.45, 0.4, 0.6, 0.72, 0.85, 1].map((h, i) => <div key={i} style={{ flex: 1, height: `${h * 72 * grow}%`, background: i === 6 ? MINT : `${MINT}88`, borderRadius: `${u}px ${u}px 0 0` }} />)}
        </div>
      </>
    );
  }
  if (n === 5) return (
    <div style={{ position: "absolute", left: "5%", right: "5%", top: "6%", background: "#EFE7DD", borderRadius: 2.6 * u, overflow: "hidden", boxShadow: `0 ${u}px ${4 * u}px #0004` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 1.4 * u, background: "#1F7A5C", color: "#fff", padding: `${1.6 * u}px ${2.2 * u}px`, fontFamily: FONT }}>
        <div style={{ width: 4.4 * u, height: 4.4 * u, borderRadius: "50%", background: "#ffffff33", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 2.2 * u }}>A</div>
        <div><div style={{ fontWeight: 800, fontSize: 2.6 * u }}>Your Academy</div><div style={{ fontWeight: 500, fontSize: 1.8 * u, opacity: 0.8 }}>WhatsApp · new enquiries</div></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 1.8 * u, padding: 2 * u }}>
        {c.msgs.map((m, i) => {
          const s = useSpring(at + 0.5 + i * 0.4);
          const q = useSpring(at + 0.9 + i * 0.4, { damping: 11, stiffness: 220 });
          return (
            <div key={m} style={{ alignSelf: "flex-start", maxWidth: "88%", opacity: s, transform: `translateY(${(1 - s) * 4 * u}px)` }}>
              <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 2.9 * u, color: INK, background: "#fff", borderRadius: `${0.6 * u}px ${2.4 * u}px ${2.4 * u}px ${2.4 * u}px`, padding: `${1.3 * u}px ${2.2 * u}px`, boxShadow: `0 ${0.3 * u}px ${0.8 * u}px #0002` }}>
                {m}<span style={{ marginLeft: 1.2 * u, fontSize: 1.7 * u, color: GREY }}>{["6:42 pm", "6:44 pm", "6:51 pm"][i]}</span>
              </div>
              <div style={{ marginTop: 0.7 * u, transform: `scale(${q})`, transformOrigin: "left", display: "inline-block", fontFamily: FONT, fontWeight: 800, fontSize: 2.1 * u, color: "#fff", background: "#1FA855", padding: `${0.4 * u}px ${1.4 * u}px`, borderRadius: 2 * u }}>QUALIFIED ✓</div>
            </div>
          );
        })}
      </div>
    </div>
  );
  // n === 6: bookings
  return (
    <>
      <SlotBoard status="booked" at={at + 0.5} title={c.s6board} hours={["Mon 6 PM", "Wed 7 PM", "Fri 6 PM", "Sat 8 AM", "Sun 9 AM"]} />
      <div style={{ position: "absolute", left: "8%", right: "8%", bottom: "8%", display: "flex", justifyContent: "center" }}>
        <Chip at={at + 1.3} color={MINT} style={{ fontSize: 3.4 * u }}><Check /> {c.done}</Chip>
      </div>
    </>
  );
};

const StepScene: React.FC<{ s: Step }> = ({ s }) => {
  const t = useT();
  const num = useSpring(s.at, { damping: 12, stiffness: 200 });
  return (
    <AbsoluteFill>
      <Tracker current={s.n} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 22 * u }}>
        <div style={{ display: "flex", alignItems: "center", gap: 3 * u }}>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 16 * u, color: MINT, lineHeight: 0.9, transform: `scale(${0.6 + 0.4 * num})`, opacity: num }}>{s.n}</div>
          <Pop at={s.at + 0.25} from={20}><div style={{ fontFamily: FONT, fontWeight: 800, fontSize: (s.n === 5 || s.title.length > 18 ? 5.6 : 7) * u, lineHeight: 1.04, color: INK, letterSpacing: -0.25 * u, whiteSpace: "pre-line" }}>{s.n === 5 ? <>Qualified enquiries<br /><span style={{ color: "#1FA855" }}>on WhatsApp</span></> : s.title}</div></Pop>
        </div>
        <div style={{ marginTop: 5 * u }}>
          <CourtCard kind={s.court} at={s.at + 0.05} w={60}><Gear kind={s.court} t={t} yA={42} yB={120} s={0.85} /><Overlay n={s.n} at={s.at} /></CourtCard>
        </div>
        <Pop at={s.at + 0.7} from={20} style={{ marginTop: 5 * u }}><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 3.6 * u, color: INK, background: PAPER, border: "1px solid #e3e7e5", borderRadius: 4 * u, padding: `${1.6 * u}px ${3.6 * u}px` }}>{s.line}</div></Pop>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 5. before / after */
const BeforeAfter: React.FC = () => {
  const t = useT(); const c = useCfg();
  const after = interpolate(t, [25.8, 26.3], [0, 1], { ...clamp, easing: ease });
  const Col: React.FC<{ label: string; color: string; status: "empty" | "booked"; at: number; on: number }> = ({ label, color, status, at, on }) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2.4 * u, opacity: 0.25 + 0.75 * on }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 5.4 * u, color, letterSpacing: 0.3 * u }}>{label}</div>
      <CourtCard kind={c.court} at={at} w={42} dim={status === "empty" ? 0.35 : 0} tilt={0}>
        {status === "booked" ? <Gear kind={c.court} t={t} yA={42} yB={122} s={0.9} /> : <Gear kind={c.court} t={t} mode="idle" yB={128} s={0.8} />}
        <div style={{ position: "absolute", left: "6%", right: "6%", top: "5%", display: "flex", flexDirection: "column", gap: 1 * u }}>
          {["6 PM", "7 PM", "8 PM", "9 PM"].map((h, i) => (
            <div key={h} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#ffffffee", borderRadius: 1.4 * u, padding: `${0.8 * u}px ${1.4 * u}px` }}>
              <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 2.5 * u, color: INK }}>{h}</span>
              <Tag text={status === "empty" ? "EMPTY" : "BOOKED"} color={status === "empty" ? RED : MINT} at={at + 0.2 + i * 0.1} style={{ fontSize: 2 * u }} />
            </div>
          ))}
        </div>
      </CourtCard>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 3.2 * u, color: INK }}>{status === "empty" ? "Empty slots" : c.afterLabel}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <div style={{ display: "flex", gap: 4 * u, alignItems: "flex-start" }}>
        <Col label="BEFORE" color={RED} status="empty" at={23.8} on={1 - after * 0.6} />
        <div style={{ width: 0.4 * u, alignSelf: "stretch", background: `linear-gradient(transparent, #d9dedb, transparent)` }} />
        <Col label="AFTER" color={MINT} status="booked" at={25.87} on={after} />
      </div>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 6. CTA */
const Cta: React.FC = () => {
  const t = useT();
  const c = useCfg();
  const pulse = 1 + 0.04 * Math.max(0, Math.sin((t - 30.2) * 6)) * (t > 30.2 ? 1 : 0);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 4.5 * u }}>
      <div style={{ position: "absolute", top: 4 * u }}><HeroGear kind={c.court} t={t} enter={interpolate(t, [27.5, 28.1], [0, 1], clamp)} size={52 * u} /></div>
      <div>
        <Pop at={27.5}><H1 size={8.5}>Turn your ads into</H1></Pop>
        <Pop at={28.6}><H1 size={13} color={MINT}>{c.ctaWord}</H1></Pop>
      </div>
      <Pop at={29.1}><Logo size={6.2} /></Pop>
      <Pop at={29.62} from={30}>
        <div style={{ transform: `scale(${pulse})`, fontFamily: FONT, fontWeight: 800, fontSize: 7.5 * u, color: "#fff", background: RED, padding: `${2.6 * u}px ${8 * u}px`, borderRadius: 5 * u, boxShadow: `0 ${1.6 * u}px ${5 * u}px ${RED}55` }}>Book a demo</div>
      </Pop>
      <div style={{ position: "absolute", bottom: 5 * u, display: "flex", gap: 2 * u }}>
        {[0, 1, 2].map((i) => {
          const s = useSpring(28 + i * 0.1);
          return <div key={i} style={{ position: "relative", width: 24 * u, height: 38.4 * u, borderRadius: 2 * u, overflow: "hidden", opacity: s, transform: `translateY(${(1 - s) * 6 * u}px) rotate(${(i - 1) * 3}deg)`, boxShadow: `0 ${u}px ${3 * u}px #0002` }}><Court kind={c.court} style={{ width: "100%", height: "100%" }} /><Gear kind={c.court} t={t + i * 0.5} /></div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Quick white flash on scene changes. */
const Cut: React.FC<{ at: number }> = ({ at }) => {
  const t = useT(); const o = interpolate(t, [at - 0.06, at, at + 0.16], [0, 0.85, 0], clamp);
  return o > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: o }} /> : null;
};

const S = (a: number, b: number) => ({ from: Math.round(a * FPS_S), durationInFrames: Math.round((b - a) * FPS_S) });

const Stage: React.FC = () => { const STEPS = makeSteps(useCfg()); return (
  <AbsoluteFill style={{ background: "#fff" }}>
    <Paper />
    <Sequence {...S(1.4, 2.9)}><Owners /></Sequence>
    <Sequence {...S(2.9, 6.55)}><Pain /></Sequence>
    <Sequence {...S(6.55, 9.45)}><How /></Sequence>
    {STEPS.map((s) => <Sequence key={s.n} {...S(s.at, s.end)}><StepScene s={s} /></Sequence>)}
    <Sequence {...S(23.72, 27.45)}><BeforeAfter /></Sequence>
    <Sequence {...S(27.45, 32)}><Cta /></Sequence>
    <Sequence {...S(0, 1.4)}><Flash /></Sequence>
    {[1.4, 2.9, 6.55, ...STEPS.map((s) => s.at), 23.72, 27.45].map((c) => <Cut key={c} at={c} />)}
  </AbsoluteFill>
); };

export const SportAd: React.FC<{ sport: string; audio?: string }> = ({ sport, audio }) => {
  const frame = useCurrentFrame(); const { width, height } = useVideoConfig();
  const k = Math.min(width / 1080, height / 1920);
  return (
    <Cfg.Provider value={SPORTS[sport]}><Clock.Provider value={frame}>
      <AbsoluteFill style={{ background: "#fff", alignItems: "center", justifyContent: "center" }}>
        {height / width < 1.5 && <Paper />}
        {height / width < 1.5 && frame < Math.round(1.4 * FPS_S) && <WideFlash />}
        <div style={{ position: "relative", width: 1080, height: 1920, transform: `scale(${k})`, flex: "none", overflow: "hidden" }}>
          <Stage />
        </div>
      </AbsoluteFill>
      {audio && <Audio src={staticFile(audio)} />}
    </Clock.Provider></Cfg.Provider>
  );
};
