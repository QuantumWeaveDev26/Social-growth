import React from "react";
import { AbsoluteFill, Audio, Img, interpolate, spring, staticFile, useCurrentFrame, Easing } from "remotion";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";

/** Phone-camera style footage of a laptop running the Quantum Weave AI dashboard. No overlay text. 1080x1920, 10 s. */
export const FPS_SS = 30;
export const DURATION_SS = 10 * FPS_SS;
const SANS = "'Plus Jakarta Sans', sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const TEAL = "#18AFA6", INK = "#14181F", MUTED = "#7A8391", LINE = "#E8EBF0";

const FEED = [
  { at: 0.4, ic: "call", c: "#7C5CFF", who: "Apex Logistics", what: "AI call completed", tag: "Interested", tc: "#16A34A" },
  { at: 1.6, ic: "wa", c: "#25A35A", who: "Nova Clinics", what: "WhatsApp follow-up sent", tag: "Replied", tc: "#2563EB" },
  { at: 2.8, ic: "mail", c: "#F59E0B", who: "Urban Interiors", what: "Email opened · 3rd follow-up", tag: "Warm", tc: "#D97706" },
  { at: 4.0, ic: "cal", c: TEAL, who: "Bright Academy", what: "Meeting booked · Thu 11:30", tag: "Booked", tc: "#16A34A" },
  { at: 5.4, ic: "call", c: "#7C5CFF", who: "Metro Dental", what: "AI call · qualified lead", tag: "Hot", tc: "#DC2626" },
  { at: 6.8, ic: "wa", c: "#25A35A", who: "GreenLeaf Cafe", what: "Offer matched · sent on WhatsApp", tag: "Sent", tc: "#2563EB" },
];
const Ico: React.FC<{ k: string }> = ({ k }) => {
  const p = { fill: "none", stroke: "#fff", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (k === "call") return <svg width="22" height="22" viewBox="0 0 24 24"><path {...p} d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>;
  if (k === "wa") return <svg width="22" height="22" viewBox="0 0 24 24"><path {...p} d="M4 20l1.3-4A8 8 0 1 1 8 18.7Z" /></svg>;
  if (k === "mail") return <svg width="22" height="22" viewBox="0 0 24 24"><rect {...p} x="3" y="5" width="18" height="14" rx="2" /><path {...p} d="m3 7 9 6 9-6" /></svg>;
  return <svg width="22" height="22" viewBox="0 0 24 24"><rect {...p} x="3" y="5" width="18" height="16" rx="2" /><path {...p} d="M3 10h18M8 3v4M16 3v4" /></svg>;
};

/** The laptop screen contents (1600 x 1000). */
const Dashboard: React.FC<{ t: number }> = ({ t }) => {
  const k = (a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const count = (from: number, to: number) => Math.round(from + (to - from) * k(0.3, 8.5));
  const kpis = [
    { l: "Leads today", v: count(96, 131), d: "+18%", c: TEAL },
    { l: "AI calls made", v: count(288, 347), d: "+24%", c: "#7C5CFF" },
    { l: "WhatsApp sent", v: count(1088, 1216), d: "+11%", c: "#25A35A" },
    { l: "Meetings booked", v: count(31, 38), d: "+9%", c: "#F59E0B" },
  ];
  const pts = [12, 18, 15, 24, 22, 31, 29, 38, 36, 47, 52, 61];
  const draw = k(0.4, 3.2);
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${i * 60} ${200 - p * 3}`).join(" ");
  return (
    <div style={{ width: 1600, height: 1000, background: "#F6F7FA", display: "flex", fontFamily: SANS, color: INK }}>
      {/* sidebar */}
      <div style={{ width: 250, background: "#0E1F24", padding: "28px 20px", display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 30 }}><Img src={staticFile("qw-logo.png")} style={{ height: 34, width: "auto" }} /><div style={{ color: "#fff", fontWeight: 800, fontSize: 18 }}>Quantum Weave</div></div>
        {["Dashboard", "Leads", "Campaigns", "AI Calls", "WhatsApp", "Email", "Automations", "Reports"].map((n, i) => (
          <div key={n} style={{ padding: "12px 14px", borderRadius: 10, color: i ? "#9FB3B8" : "#fff", background: i ? "transparent" : "#18AFA633", fontWeight: 600, fontSize: 16 }}>{n}</div>
        ))}
      </div>
      {/* main */}
      <div style={{ flex: 1, padding: "26px 34px", display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div><div style={{ fontSize: 15, color: MUTED, fontWeight: 600 }}>Pipeline overview</div><div style={{ fontSize: 30, fontWeight: 800 }}>Good morning 👋</div></div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ padding: "10px 16px", borderRadius: 10, background: "#fff", border: `1px solid ${LINE}`, color: MUTED, fontSize: 15, width: 260 }}>Search leads…</div>
            <div style={{ padding: "11px 18px", borderRadius: 10, background: TEAL, color: "#fff", fontWeight: 700, fontSize: 15 }}>● Automations live</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 18 }}>
          {kpis.map((q) => (
            <div key={q.l} style={{ flex: 1, background: "#fff", borderRadius: 16, padding: "18px 20px", border: `1px solid ${LINE}`, boxShadow: "0 2px 6px #0000000a" }}>
              <div style={{ fontSize: 14, color: MUTED, fontWeight: 600 }}>{q.l}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 6 }}><div style={{ fontSize: 36, fontWeight: 800 }}>{q.v.toLocaleString("en-IN")}</div><div style={{ fontSize: 14, fontWeight: 700, color: "#16A34A" }}>{q.d}</div></div>
              <div style={{ height: 5, borderRadius: 3, background: "#EEF1F5", marginTop: 12 }}><div style={{ height: 5, borderRadius: 3, width: `${40 + 50 * k(0.3, 8.5)}%`, background: q.c }} /></div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 18, flex: 1 }}>
          <div style={{ flex: 1.25, display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ background: "#fff", borderRadius: 16, padding: 22, border: `1px solid ${LINE}` }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><div style={{ fontWeight: 800, fontSize: 18 }}>Qualified leads</div><div style={{ fontSize: 14, color: MUTED }}>Last 12 weeks</div></div>
              <svg width="680" height="220" viewBox="-10 0 690 220" style={{ marginTop: 10 }}>
                {[0, 1, 2, 3].map((i) => <line key={i} x1={0} x2={660} y1={30 + i * 55} y2={30 + i * 55} stroke={LINE} />)}
                <path d={`${path} L 660 205 L 0 205 Z`} fill="#18AFA61f" style={{ clipPath: `inset(0 ${100 - draw * 100}% 0 0)` }} />
                <path d={path} fill="none" stroke={TEAL} strokeWidth={4} strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
                {draw > 0.98 && <circle cx={660} cy={200 - 61 * 3} r={7} fill={TEAL} stroke="#fff" strokeWidth={3} />}
              </svg>
            </div>
            <div style={{ background: "#fff", borderRadius: 16, padding: 22, border: `1px solid ${LINE}`, flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 14 }}>Pipeline</div>
              <div style={{ display: "flex", gap: 14 }}>
                {[["New", 42, "#94A3B8"], ["Contacted", 31, "#7C5CFF"], ["Replied", 19, "#25A35A"], ["Meeting", 12, TEAL], ["Won", 7, "#F59E0B"]].map(([n, v, c], i) => (
                  <div key={n as string} style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, color: MUTED, fontWeight: 600 }}>{n}</div>
                    <div style={{ height: 120, display: "flex", alignItems: "flex-end", marginTop: 8 }}><div style={{ width: "100%", height: `${(v as number) / 42 * 100 * k(0.6 + i * 0.15, 2.4 + i * 0.15)}%`, background: c as string, borderRadius: 8 }} /></div>
                    <div style={{ fontWeight: 800, fontSize: 18, marginTop: 6 }}>{Math.round((v as number) * k(0.6 + i * 0.15, 2.4 + i * 0.15))}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div style={{ flex: 1, background: "#fff", borderRadius: 16, padding: 22, border: `1px solid ${LINE}`, overflow: "hidden" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><div style={{ fontWeight: 800, fontSize: 18 }}>Live activity</div><div style={{ fontSize: 13, fontWeight: 700, color: "#DC2626" }}>● LIVE</div></div>
            <div style={{ display: "flex", flexDirection: "column-reverse", gap: 12, marginTop: 16, justifyContent: "flex-end" }}>
              {FEED.filter((e) => t > e.at - 0.05).map((e) => {
                const s = spring({ frame: Math.round((t - e.at) * FPS_SS), fps: FPS_SS, config: { damping: 18, stiffness: 160 } });
                return (
                  <div key={e.who} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, border: `1px solid ${LINE}`, background: s < 0.95 ? "#F0FBFA" : "#fff", opacity: s, transform: `translateY(${(1 - s) * -24}px)` }}>
                    <div style={{ width: 38, height: 38, borderRadius: 10, background: e.c, display: "grid", placeItems: "center" }}><Ico k={e.ic} /></div>
                    <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 15 }}>{e.who}</div><div style={{ fontSize: 13, color: MUTED }}>{e.what}</div></div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: e.tc, background: e.tc + "18", padding: "5px 10px", borderRadius: 20 }}>{e.tag}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/** Screen + laptop body, as one plane the "camera" looks at. */
const Laptop: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: "relative", width: 1720, height: 1400 }}>
    {/* lid / bezel */}
    <div style={{ position: "absolute", left: 0, top: 0, width: 1720, height: 1110, background: "#0C0D10", borderRadius: "34px 34px 10px 10px", boxShadow: "0 0 0 3px #2a2c31" }}>
      <div style={{ position: "absolute", left: 60, top: 55, width: 1600, height: 1000, overflow: "hidden", borderRadius: 6 }}>
        <Dashboard t={t} />
        {/* filmed-screen texture: pixel grid, glow, reflection */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(0deg, #00000008 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, #00000006 0 1px, transparent 1px 3px)" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg, #ffffff26 0%, transparent 30%, transparent 70%, #ffffff10 100%)" }} />
      </div>
      <div style={{ position: "absolute", left: 856, top: 22, width: 10, height: 10, borderRadius: "50%", background: "#1d2026" }} />
    </div>
    {/* hinge + keyboard deck */}
    <div style={{ position: "absolute", left: -40, top: 1110, width: 1800, height: 290, background: "linear-gradient(180deg, #2b2d32, #1b1c20)", borderRadius: "6px 6px 30px 30px" }}>
      {Array.from({ length: 4 }, (_, r) => (
        <div key={r} style={{ position: "absolute", left: 150 + r * 20, top: 34 + r * 62, display: "flex", gap: 12 }}>
          {Array.from({ length: 14 - r }, (_, i) => <div key={i} style={{ width: 92, height: 52, borderRadius: 9, background: "#0f1013", boxShadow: "inset 0 -3px 0 #000, 0 1px 0 #3a3c42" }} />)}
        </div>
      ))}
    </div>
  </div>
);

export const ScreenShot: React.FC = () => {
  const f = useCurrentFrame(); const t = f / FPS_SS;
  // camera move: push-in + pan from KPIs to live feed, handheld jitter
  const k = Easing.inOut(Easing.sin)(Math.min(1, t / 10));
  const jx = Math.sin(t * 1.7) * 6 + Math.sin(t * 4.3) * 2.5, jy = Math.cos(t * 1.3) * 5 + Math.sin(t * 3.7) * 2;
  const jr = Math.sin(t * 0.9) * 0.5;
  const scale = interpolate(k, [0, 1], [1.5, 1.85]);
  const px = interpolate(k, [0, 1], [-260, -640]), py = interpolate(k, [0, 1], [90, -60]);
  const focusY = interpolate(k, [0, 1], [36, 46]);   // % from top where the focus band sits
  const scene = (
    <div style={{ position: "absolute", left: "50%", top: "46%", width: 1720, height: 1400, marginLeft: -860, marginTop: -560,
      transform: `translate(${px + jx}px, ${py + jy}px) perspective(1600px) rotateX(24deg) rotateY(-16deg) rotateZ(${-7 + jr}deg) scale(${scale})`, transformOrigin: "50% 40%" }}>
      <Laptop t={t} />
    </div>
  );
  return (
    <AbsoluteFill style={{ background: "#120D08", overflow: "hidden" }}>
      {/* warm room + bokeh */}
      <AbsoluteFill style={{ background: "radial-gradient(circle at 70% 8%, #E9B44C 0%, #8A5A1C 22%, #2A1A0C 48%, #120D08 75%)" }} />
      {[[860, 120, 170, "#FFD27A"], [640, 60, 90, "#FFE3A8"], [980, 300, 120, "#FFB84D"], [180, 90, 70, "#F6C97A"], [420, 210, 60, "#FFD98F"]].map(([x, y, r, c], i) => (
        <div key={i} style={{ position: "absolute", left: (x as number) - (r as number) + Math.sin(t * 0.5 + i) * 10, top: (y as number) - (r as number), width: (r as number) * 2, height: (r as number) * 2, borderRadius: "50%", background: c as string, opacity: 0.35, filter: "blur(18px)" }} />
      ))}
      {/* sharp layer */}
      {scene}
      {/* depth of field: blurred copy masked outside the focus band */}
      <AbsoluteFill style={{ filter: "blur(9px)", WebkitMaskImage: `linear-gradient(180deg, #000 0%, #000 ${focusY - 22}%, transparent ${focusY - 8}%, transparent ${focusY + 10}%, #000 ${focusY + 26}%, #000 100%)`, maskImage: `linear-gradient(180deg, #000 0%, #000 ${focusY - 22}%, transparent ${focusY - 8}%, transparent ${focusY + 10}%, #000 ${focusY + 26}%, #000 100%)` }}>
        {scene}
      </AbsoluteFill>
      {/* screen bloom, warm grade, vignette, grain */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #ffffff14, transparent 60%)", mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: "#FF9A3C", opacity: 0.07, mixBlendMode: "overlay" }} />
      <AbsoluteFill style={{ boxShadow: "inset 0 0 260px 60px #000000b0" }} />
      <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.12, mixBlendMode: "overlay" }}>
        <filter id="gr"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={f % 8} /></filter><rect width="100%" height="100%" filter="url(#gr)" />
      </svg>
      <Audio src={staticFile("screen_lofi.mp3")} />
    </AbsoluteFill>
  );
};
