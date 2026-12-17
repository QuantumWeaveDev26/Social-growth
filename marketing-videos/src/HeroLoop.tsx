import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";

/** brandmintai.io hero background: seamless 12 s loop of floating "live" service cards. No audio. */
export const FPS_H = 30;
export const LOOP_S = 12;
export const DURATION_H = LOOP_S * FPS_H;
const SANS = "'Plus Jakarta Sans', sans-serif";
const MINT = "#2BD4A4", TEAL = "#18AFA6", NAVY = "#10384E", INK = "#E9F3F6", DIM = "#8FB0BC";
const TAU = Math.PI * 2;
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ez = (x: number) => 1 - (1 - cl(x)) ** 3;
/** 0→1 in, hold, 1→0 out, inside one loop (all times in seconds within 0..12) */
const life = (t: number, a: number, b: number, fade = 0.4) => cl((t - a) / fade) * cl((b - t) / fade);

const Card: React.FC<{ x: number; y: number; w: number; h: number; t: number; ph: number; children: React.ReactNode; glow?: string }> = ({ x, y, w, h, t, ph, children, glow = MINT }) => {
  const fx = Math.sin((t / LOOP_S) * TAU + ph) * 6, fy = Math.cos((t / LOOP_S) * TAU * 2 + ph) * 8;
  return (
    <div style={{ position: "absolute", left: x + fx, top: y + fy, width: w, height: h, borderRadius: 24, padding: 22,
      background: "linear-gradient(160deg, rgba(255,255,255,0.11), rgba(255,255,255,0.04))", border: "1px solid rgba(255,255,255,0.14)",
      boxShadow: `0 30px 60px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.03), 0 0 60px ${glow}14`, overflow: "hidden", fontFamily: SANS, color: INK }}>
      {children}
    </div>
  );
};
const Tag: React.FC<{ c?: string; children: React.ReactNode }> = ({ c = MINT, children }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, color: c, letterSpacing: 0.4 }}>
    <span style={{ width: 8, height: 8, borderRadius: 4, background: c, boxShadow: `0 0 10px ${c}` }} />{children}
  </div>
);

/* ---------------- cards ---------------- */
const Workflow: React.FC<{ t: number }> = ({ t }) => {
  const nodes = [["New lead", "#7C9CFF"], ["AI qualifies", MINT], ["WhatsApp", "#25D366"], ["CRM update", "#F5B94A"], ["Meeting booked", TEAL]];
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between" }}><Tag>Automation · running</Tag><div style={{ fontSize: 14, color: DIM }}>24 runs today</div></div>
      <div style={{ position: "relative", marginTop: 46, height: 120 }}>
        <svg width="600" height="120" style={{ position: "absolute", inset: 0 }}>
          {nodes.slice(0, -1).map((_, i) => <line key={i} x1={60 + i * 120} y1={40} x2={180 + i * 120} y2={40} stroke="rgba(255,255,255,0.18)" strokeWidth={2} strokeDasharray="5 6" />)}
          {[0, 1, 2].map((k) => { const p = ((t / LOOP_S) * 2 + k / 3) % 1; const x = 60 + p * 480; return <circle key={k} cx={x} cy={40} r={6} fill={MINT} style={{ filter: `drop-shadow(0 0 8px ${MINT})` }} />; })}
        </svg>
        {nodes.map(([n, c], i) => {
          const p = ((t / LOOP_S) * 2) % 1, on = Math.abs(p * 4 - i) < 0.5;
          return (
            <div key={n} style={{ position: "absolute", left: 60 + i * 120 - 30, top: 10, width: 60, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ width: 60, height: 60, borderRadius: 18, background: `${c}22`, border: `2px solid ${c}${on ? "" : "88"}`, boxShadow: on ? `0 0 24px ${c}aa` : "none", transform: `scale(${on ? 1.08 : 1})` }} />
              <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: on ? "#fff" : DIM, whiteSpace: "nowrap" }}>{n}</div>
            </div>
          );
        })}
      </div>
    </>
  );
};
const WhatsApp: React.FC<{ t: number }> = ({ t }) => {
  const msgs: [number, number, boolean, string][] = [
    [0.6, 11.2, false, "Hi! Do you have slots this Saturday?"],
    [1.9, 11.2, true, "Hi Priya 👋 Yes! 10 AM, 12 PM or 4 PM?"],
    [3.6, 11.2, false, "12 PM works"],
    [4.9, 11.2, true, "Booked ✅ Saturday, 12 PM. See you!"],
    [6.6, 11.2, true, "Reminder set · invoice sent"],
  ];
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 12, paddingBottom: 14, borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
        <div style={{ width: 40, height: 40, borderRadius: 20, background: "#25D366", display: "grid", placeItems: "center" }}>
          <svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7Z" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" /></svg></div>
        <div><div style={{ fontWeight: 800, fontSize: 17 }}>WhatsApp Automation</div><div style={{ fontSize: 13, color: MINT }}>● replying instantly</div></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
        {msgs.map(([a, b, bot, m], i) => {
          const o = life(t, a, b); if (o <= 0) return null;
          return <div key={i} style={{ alignSelf: bot ? "flex-end" : "flex-start", maxWidth: "84%", opacity: o, transform: `translateY(${(1 - ez((t - a) / 0.4)) * 14}px)`,
            background: bot ? "linear-gradient(135deg,#1f8a6f,#16695a)" : "rgba(255,255,255,0.1)", padding: "11px 15px", borderRadius: bot ? "16px 16px 4px 16px" : "16px 16px 16px 4px", fontSize: 15, fontWeight: 600, lineHeight: 1.35 }}>{m}</div>;
        })}
        {life(t, 1.2, 1.9, 0.15) > 0 || life(t, 4.2, 4.9, 0.15) > 0 ? <div style={{ alignSelf: "flex-end", fontSize: 13, color: DIM }}>AI is typing…</div> : null}
      </div>
    </>
  );
};
const Agent: React.FC<{ t: number }> = ({ t }) => (
  <>
    <Tag c="#9B8CFF">AI Agent · live call</Tag>
    <div style={{ display: "flex", alignItems: "center", gap: 4, height: 90, marginTop: 22 }}>
      {Array.from({ length: 30 }, (_, i) => {
        const h = 14 + Math.abs(Math.sin(t * 7 + i * 0.7) * Math.sin(t * 2.3 + i * 0.25)) * 70;
        return <div key={i} style={{ width: 5, height: h, borderRadius: 3, background: `linear-gradient(180deg, #B7A9FF, ${MINT})`, opacity: 0.9 }} />;
      })}
    </div>
    <div style={{ marginTop: 18, fontSize: 15, color: "#dfe9ee", lineHeight: 1.45 }}>“I can book you in for a demo on Thursday — does 11:30 work?”</div>
    <div style={{ marginTop: 14, fontSize: 13, color: DIM }}>02:14 · Qualified ✓</div>
  </>
);
const Scan: React.FC<{ t: number }> = ({ t }) => {
  const p = ez(((t % LOOP_S) - 0.5) / 3) * (1 - cl((t - 11.2) / 0.6));
  const score = Math.round(82 * p), R = 54, C = TAU * R;
  return (
    <>
      <Tag c="#F5B94A">Quantum Growth Scan™</Tag>
      <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 20 }}>
        <svg width="130" height="130" viewBox="0 0 130 130"><circle cx="65" cy="65" r={R} stroke="rgba(255,255,255,0.12)" strokeWidth="12" fill="none" />
          <circle cx="65" cy="65" r={R} stroke="#F5B94A" strokeWidth="12" fill="none" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - 0.82 * p)} transform="rotate(-90 65 65)" />
          <text x="65" y="74" textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize="34" fill="#fff">{score}</text></svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
          {[["Leads", 0.9], ["Follow-ups", 0.62], ["Response", 0.78]].map(([n, v], i) => (
            <div key={n as string}><div style={{ fontSize: 12, color: DIM, fontWeight: 600 }}>{n}</div>
              <div style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,0.1)", marginTop: 4 }}><div style={{ height: 6, borderRadius: 3, width: `${(v as number) * 100 * ez(p * 1.2 - i * 0.1)}%`, background: "#F5B94A" }} /></div></div>
          ))}
        </div>
      </div>
    </>
  );
};
const Ads: React.FC<{ t: number }> = ({ t }) => {
  const k = ez(((t % LOOP_S) - 1) / 4) * (1 - cl((t - 11.2) / 0.6));
  const pts = [8, 12, 11, 17, 16, 23, 27, 26, 34, 41];
  const d = pts.map((p, i) => `${i ? "L" : "M"} ${i * 38} ${110 - p * 2.3}`).join(" ");
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between" }}><Tag c="#7C9CFF">Meta Ads · Leads</Tag><div style={{ fontWeight: 800, fontSize: 26 }}>+{Math.round(128 * k)}</div></div>
      <svg width="360" height="120" style={{ marginTop: 14 }}>
        <path d={`${d} L 342 120 L 0 120 Z`} fill="url(#ga)" style={{ clipPath: `inset(0 ${100 - k * 100}% 0 0)` }} />
        <defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7C9CFF" stopOpacity="0.45" /><stop offset="1" stopColor="#7C9CFF" stopOpacity="0" /></linearGradient></defs>
        <path d={d} fill="none" stroke="#9DB4FF" strokeWidth="3" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - k} />
      </svg>
    </>
  );
};
const Stats: React.FC<{ t: number }> = ({ t }) => {
  const k = ez(((t % LOOP_S) - 0.8) / 5) * (1 - cl((t - 11.2) / 0.6));
  return (
    <div style={{ display: "flex", justifyContent: "space-between", height: "100%", alignItems: "center" }}>
      {[["Hours saved / week", 36], ["Replies automated", 1240], ["Meetings booked", 38]].map(([n, v]) => (
        <div key={n as string}><div style={{ fontSize: 34, fontWeight: 800 }}>{Math.round((v as number) * k).toLocaleString("en-IN")}</div><div style={{ fontSize: 13, color: DIM, fontWeight: 600 }}>{n}</div></div>
      ))}
    </div>
  );
};

/* ---------------- scene ---------------- */
const Board: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: "relative", width: 1100, height: 880 }}>
    <Card x={0} y={40} w={640} h={250} t={t} ph={0}><Workflow t={t} /></Card>
    <Card x={680} y={0} w={410} h={520} t={t} ph={1.3} glow="#25D366"><WhatsApp t={t} /></Card>
    <Card x={0} y={330} w={310} h={330} t={t} ph={2.1} glow="#9B8CFF"><Agent t={t} /></Card>
    <Card x={330} y={330} w={310} h={330} t={t} ph={3.0} glow="#F5B94A"><Scan t={t} /></Card>
    <Card x={680} y={560} w={410} h={230} t={t} ph={4.2} glow="#7C9CFF"><Ads t={t} /></Card>
    <Card x={0} y={700} w={640} h={130} t={t} ph={5.1}><Stats t={t} /></Card>
  </div>
);

export const HeroLoop: React.FC = () => {
  const f = useCurrentFrame(); const { width, height } = useVideoConfig();
  const t = (f / FPS_H) % LOOP_S;
  const wide = width / height > 1;
  const orb = (cx: number, cy: number, r: number, c: string, ph: number) => (
    <div style={{ position: "absolute", left: cx + Math.sin((t / LOOP_S) * TAU + ph) * 60 - r, top: cy + Math.cos((t / LOOP_S) * TAU + ph) * 40 - r, width: r * 2, height: r * 2, borderRadius: "50%", background: c, filter: "blur(90px)", opacity: 0.5 }} />
  );
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 70% 40%, #164a63 0%, ${NAVY} 40%, #071c27 100%)`, overflow: "hidden" }}>
      {orb(wide ? 1500 : 540, wide ? 300 : 1200, 260, "#1BA58A", 0)}
      {orb(wide ? 1100 : 300, wide ? 850 : 1650, 220, "#2B5BD8", 2)}
      {orb(wide ? 1800 : 900, wide ? 900 : 1500, 180, "#6B4CE0", 4)}
      {/* grid */}
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)", backgroundSize: "64px 64px",
        backgroundPosition: `${(t / LOOP_S) * 64}px ${(t / LOOP_S) * 64}px`, maskImage: "radial-gradient(ellipse at 65% 50%, #000 20%, transparent 75%)", WebkitMaskImage: "radial-gradient(ellipse at 65% 50%, #000 20%, transparent 75%)" }} />
      {/* floating board */}
      <div style={wide
        ? { position: "absolute", left: 800, top: 110, transform: `perspective(2200px) rotateY(-16deg) rotateX(5deg) rotateZ(1deg) scale(${0.96 + 0.02 * Math.sin((t / LOOP_S) * TAU)})`, transformOrigin: "0% 50%" }
        : { position: "absolute", left: 540 - 550 * 0.88, top: 820, transform: `perspective(2200px) rotateX(10deg) scale(${0.88 + 0.015 * Math.sin((t / LOOP_S) * TAU)})`, transformOrigin: "50% 0%" }}>
        <Board t={t} />
      </div>
      {/* calm zone for the headline */}
      <AbsoluteFill style={{ background: wide ? "linear-gradient(90deg, rgba(7,28,39,0.92) 0%, rgba(7,28,39,0.65) 30%, rgba(7,28,39,0) 52%)" : "linear-gradient(180deg, rgba(7,28,39,0.95) 0%, rgba(7,28,39,0.6) 30%, rgba(7,28,39,0) 45%)" }} />
      <AbsoluteFill style={{ boxShadow: "inset 0 0 220px rgba(0,0,0,0.45)" }} />
    </AbsoluteFill>
  );
};
