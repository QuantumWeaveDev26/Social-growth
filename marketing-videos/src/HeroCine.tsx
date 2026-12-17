import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

/** brandmintai.io hero: cinematic, text-free 20 s seamless loop. Palette from the live site (cyan → royal blue → indigo). */
export const FPS_C = 30;
export const LOOP_C = 20;
export const DURATION_C = LOOP_C * FPS_C;
const CY = "#3FE0F0", TQ = "#1FB5C9", BL = "#2B5BE0", IN = "#4B3FD0", DEEP = "#071040", WHITE = "#EAF8FF";
const TAU = Math.PI * 2;
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ez = (x: number) => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const out3 = (x: number) => 1 - (1 - cl(x)) ** 3;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const SCENE = 2.5;

/* ------------------------------------------------------------ building blocks */
const Glow: React.FC<{ x: number; y: number; r: number; c: string; o?: number }> = ({ x, y, r, c, o = 1 }) => (
  <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", background: `radial-gradient(circle, ${c} 0%, ${c}55 35%, transparent 70%)`, opacity: o, mixBlendMode: "screen" }} />
);
/** the AI core: layered orb + 3D rings */
const Core: React.FC<{ x: number; y: number; s: number; t: number; o?: number }> = ({ x, y, s, t, o = 1 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, opacity: o }}>
    <Glow x={0} y={0} r={260 * s} c={TQ} o={0.55} />
    <div style={{ position: "absolute", left: -90 * s, top: -90 * s, width: 180 * s, height: 180 * s, borderRadius: "50%",
      background: `radial-gradient(circle at 35% 30%, #ffffff 0%, ${CY} 18%, ${BL} 55%, ${IN} 80%, #120a4a 100%)`, boxShadow: `0 0 ${80 * s}px ${CY}aa, inset 0 0 ${40 * s}px #ffffff66` }} />
    {[0, 1, 2].map((i) => (
      <div key={i} style={{ position: "absolute", left: -(150 + i * 46) * s, top: -(150 + i * 46) * s, width: (300 + i * 92) * s, height: (300 + i * 92) * s, borderRadius: "50%",
        border: `${(2.5 - i * 0.5) * s}px solid ${i === 1 ? CY : "#8FB8FF"}`, opacity: 0.75 - i * 0.18,
        transform: `perspective(${900 * s}px) rotateX(${68 - i * 8}deg) rotateY(${i * 22}deg) rotateZ(${t * (60 + i * 25) * (i % 2 ? -1 : 1)}deg)`, boxShadow: `0 0 ${18 * s}px ${CY}66` }}>
        <div style={{ position: "absolute", left: "50%", top: -5 * s, width: 10 * s, height: 10 * s, borderRadius: "50%", background: "#fff", boxShadow: `0 0 ${14 * s}px ${CY}` }} />
      </div>
    ))}
  </div>
);
/** depth particles drifting (seamless: positions are periodic in the loop) */
const Particles: React.FC<{ T: number; n?: number; W: number; H: number; pull?: number }> = ({ T, n = 90, W, H, pull = 0 }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const z = rnd(i * 3 + 1), sp = 0.3 + z * 0.9;
      let x = ((rnd(i) * W + (T / LOOP_C) * W * sp * (rnd(i + 9) > 0.5 ? 1 : -1)) % W + W) % W;
      let y = ((rnd(i * 7) * H + Math.sin((T / LOOP_C) * TAU + i) * 30) % H + H) % H;
      x = x + (W / 2 - x) * pull * z; y = y + (H / 2 - y) * pull * z;
      const r = 1 + z * 3.5;
      return <div key={i} style={{ position: "absolute", left: x, top: y, width: r * 2, height: r * 2, borderRadius: "50%", background: z > 0.7 ? "#ffffff" : CY, opacity: 0.25 + z * 0.6, filter: z < 0.3 ? "blur(2px)" : undefined, boxShadow: `0 0 ${r * 4}px ${CY}` }} />;
    })}
  </>
);
const Glass: React.FC<{ x: number; y: number; w: number; h: number; r?: number; o?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, h, r = 22, o = 1, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: r, opacity: o, overflow: "hidden",
    background: "linear-gradient(150deg, rgba(255,255,255,0.20), rgba(255,255,255,0.05))", border: "1.5px solid rgba(200,240,255,0.35)",
    boxShadow: `0 30px 70px rgba(2,6,40,0.5), inset 0 1px 0 rgba(255,255,255,0.35), 0 0 40px ${CY}22`, ...style }}>{children}</div>
);
const Bar: React.FC<{ w: number; c?: string; o?: number; h?: number }> = ({ w, c = "rgba(220,245,255,0.55)", o = 1, h = 10 }) => <div style={{ width: w, height: h, borderRadius: h / 2, background: c, opacity: o }} />;
/** simple glyph icons, no text */
const Glyph: React.FC<{ k: string; s: number; c?: string }> = ({ k, s, c = "#fff" }) => {
  const p = { fill: "none", stroke: c, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const d: Record<string, React.ReactNode> = {
    chat: <path {...p} d="M4 5h16v11H9l-5 4V5Z" />, mail: <><rect {...p} x="3" y="5" width="18" height="14" rx="2" /><path {...p} d="m3 7 9 6 9-6" /></>,
    cal: <><rect {...p} x="3" y="5" width="18" height="16" rx="2" /><path {...p} d="M3 10h18M8 3v4M16 3v4" /></>, db: <><ellipse {...p} cx="12" cy="6" rx="8" ry="3" /><path {...p} d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
    cart: <><path {...p} d="M3 4h2l2.5 11h11L21 7H7" /><circle {...p} cx="10" cy="19" r="1.5" /><circle {...p} cx="17" cy="19" r="1.5" /></>, doc: <><path {...p} d="M6 3h8l4 4v14H6Z" /><path {...p} d="M9 12h6M9 16h6" /></>,
    phone: <path {...p} d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />, check: <path {...p} d="m5 12 5 5 9-10" />,
    heart: <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z" fill={c} />, user: <><circle {...p} cx="12" cy="8" r="4" /><path {...p} d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></>,
  };
  return <svg width={s} height={s} viewBox="0 0 24 24">{d[k]}</svg>;
};
const Tile: React.FC<{ x: number; y: number; s: number; k: string; c: string; o?: number }> = ({ x, y, s, k, c, o = 1 }) => (
  <div style={{ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, borderRadius: s * 0.28, opacity: o, display: "grid", placeItems: "center",
    background: `linear-gradient(145deg, ${c}, ${c}88)`, border: "1.5px solid rgba(255,255,255,0.45)", boxShadow: `0 0 ${s * 0.5}px ${c}aa, 0 ${s * 0.2}px ${s * 0.4}px rgba(0,0,20,0.4)` }}>
    <Glyph k={k} s={s * 0.5} />
  </div>
);
/** glowing beam with travelling pulse */
const Beam: React.FC<{ x1: number; y1: number; x2: number; y2: number; t: number; o?: number; c?: string }> = ({ x1, y1, x2, y2, t, o = 1, c = CY }) => {
  const p = (t * 0.9) % 1;
  return (
    <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: o }} width="1" height="1">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeOpacity={0.35} strokeWidth={2} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={6} strokeOpacity={0.12} />
      <circle cx={x1 + (x2 - x1) * p} cy={y1 + (y2 - y1) * p} r={6} fill="#fff" style={{ filter: `drop-shadow(0 0 8px ${c})` }} />
    </svg>
  );
};
const Figure: React.FC<{ x: number; y: number; s: number; c?: string; o?: number }> = ({ x, y, s, c = CY, o = 1 }) => (
  <div style={{ position: "absolute", left: x - s / 2, top: y - s, width: s, height: s * 1.25, opacity: o }}>
    <div style={{ position: "absolute", left: s * 0.32, top: 0, width: s * 0.36, height: s * 0.36, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, #fff, ${c})`, boxShadow: `0 0 ${s * 0.3}px ${c}` }} />
    <div style={{ position: "absolute", left: s * 0.12, top: s * 0.42, width: s * 0.76, height: s * 0.6, borderRadius: `${s * 0.38}px ${s * 0.38}px ${s * 0.12}px ${s * 0.12}px`, background: `linear-gradient(180deg, ${c}dd, ${IN}aa)`, boxShadow: `0 0 ${s * 0.3}px ${c}88` }} />
  </div>
);

/* ------------------------------------------------------------ scenes (each draws in a 1920x1080 stage; l = local 0..1 progress, t = absolute s) */
type SP = { l: number; t: number };
const S_Core: React.FC<SP> = ({ l, t }) => (
  <>
    <Core x={960} y={540} s={1.7 + 0.15 * l} t={t} />
    {Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU + t * 0.3, r = 520 - out3(l) * 260; return <Glow key={i} x={960 + Math.cos(a) * r} y={540 + Math.sin(a) * r * 0.55} r={18} c={i % 2 ? CY : "#9DB8FF"} />; })}
  </>
);
const S_Integrate: React.FC<SP> = ({ l, t }) => {
  const icons = [["chat", "#25C6A0"], ["mail", "#3B7BFF"], ["cal", "#7A5CFF"], ["db", "#18B8D8"], ["cart", "#3FD0A0"], ["doc", "#5B8CFF"]];
  return (
    <>
      <Core x={960} y={540} s={0.9} t={t} />
      {icons.map(([k, c], i) => {
        const a = (i / icons.length) * TAU + t * 0.35, rx = 470, ry = 230;
        const x = 960 + Math.cos(a) * rx, y = 540 + Math.sin(a) * ry, z = (Math.sin(a) + 1) / 2;
        const o = out3(l * 3 - i * 0.25);
        return <React.Fragment key={k}><Beam x1={x} y1={y} x2={960} y2={540} t={t + i * 0.17} o={o * 0.9} /><Tile x={x} y={y} s={90 + z * 50} k={k} c={c} o={o} /></React.Fragment>;
      })}
    </>
  );
};
const S_Personal: React.FC<SP> = ({ l, t }) => {
  const hues = [["#3FE0F0", "#2B5BE0"], ["#8B6BFF", "#3F2FB0"], ["#2BD4A4", "#167A8A"], ["#5BA8FF", "#2A3FC0"], ["#C08BFF", "#5A2FC0"]];
  return (
    <>
      <Core x={960} y={260} s={0.55} t={t} />
      {hues.map(([a, b], i) => {
        const x = 330 + i * 315, o = out3(l * 3 - i * 0.2), m = ez((l - 0.25 - i * 0.07) * 2.2);
        const shape = (i + Math.floor(t * 2)) % 3;
        return (
          <React.Fragment key={i}>
            <Beam x1={960} y1={300} x2={x} y2={610} t={t + i * 0.2} o={o * 0.7} />
            <div style={{ position: "absolute", left: x - 52, top: 540, opacity: o }}><Figure x={52} y={110} s={104} c={a} /></div>
            <Glass x={x - 125} y={700} w={250} h={230} o={o} style={{ background: `linear-gradient(150deg, ${a}${Math.round(40 + m * 60).toString(16)}, ${b}55)` }}>
              <div style={{ padding: 18, display: "flex", flexDirection: shape === 1 ? "row" : "column", gap: 12, alignItems: "flex-start" }}>
                <div style={{ width: shape === 2 ? 212 : 90, height: 80, borderRadius: shape === 0 ? 40 : 14, background: `linear-gradient(135deg, #fff9, ${a})` }} />
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}><Bar w={110 + m * 60} /><Bar w={80 + (1 - m) * 50} o={0.6} /><Bar w={120} o={0.4} /></div>
              </div>
            </Glass>
          </React.Fragment>
        );
      })}
    </>
  );
};
const S_Workforce: React.FC<SP> = ({ l, t }) => {
  const n = l < 0.25 ? 1 : l < 0.45 ? 3 : l < 0.65 ? 9 : 27;
  const cols = n === 1 ? 1 : n === 3 ? 3 : n === 9 ? 9 : 9;
  const rows = Math.ceil(n / cols);
  const s = n === 1 ? 260 : n === 3 ? 200 : n === 9 ? 130 : 110;
  return (
    <>
      <Glow x={960} y={600} r={520} c={IN} o={0.6} />
      {Array.from({ length: n }, (_, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const x = 960 + (c - (cols - 1) / 2) * s * 1.15, y = 640 + (r - (rows - 1) / 2) * s * 1.35 + s * 0.45;
        const pop = out3(((l * 10) % 2) * 1.5 - rnd(i) * 0.4);
        const col = [CY, "#8FB8FF", "#7C6CFF", "#2BD4A4"][i % 4];
        return <div key={i} style={{ position: "absolute", left: 0, top: 0, transform: `translateY(${Math.sin(t * 3 + i) * 6}px)` }}><Figure x={x} y={y} s={s * (0.85 + 0.15 * pop)} c={col} /></div>;
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: 930, height: 4, background: `linear-gradient(90deg, transparent, ${CY}, transparent)`, opacity: 0.6 }} />
    </>
  );
};
const S_Workflow: React.FC<SP> = ({ l, t }) => {
  const nodes = [[260, 540], [600, 360], [600, 720], [960, 540], [1320, 360], [1320, 720], [1660, 540]];
  const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 6]];
  const icons = ["user", "chat", "mail", "db", "cal", "phone", "check"];
  return (
    <>
      {edges.map(([a, b], i) => <Beam key={i} x1={nodes[a][0]} y1={nodes[a][1]} x2={nodes[b][0]} y2={nodes[b][1]} t={t * 1.2 + i * 0.13} o={out3(l * 3 - i * 0.12)} />)}
      {nodes.map(([x, y], i) => {
        const o = out3(l * 3 - i * 0.15), act = Math.abs(((t * 1.2) % 1) * 6 - i) < 0.6 || (i === 6 && l > 0.6);
        return (
          <div key={i} style={{ position: "absolute", left: x - 70, top: y - 70, width: 140, height: 140, opacity: o }}>
            <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px dashed ${CY}88`, transform: `rotate(${t * 70 * (i % 2 ? 1 : -1)}deg)` }} />
            <div style={{ position: "absolute", inset: 22, borderRadius: 26, display: "grid", placeItems: "center", background: act ? `linear-gradient(145deg, ${CY}, ${BL})` : "rgba(255,255,255,0.12)", border: "1.5px solid rgba(255,255,255,0.4)", boxShadow: act ? `0 0 40px ${CY}` : "none" }}>
              <Glyph k={icons[i]} s={46} />
            </div>
          </div>
        );
      })}
    </>
  );
};
const S_Exec: React.FC<SP> = ({ l, t }) => {
  const o = out3(l * 2.5);
  return (
    <>
      <div style={{ position: "absolute", left: 360, top: 170, width: 1200, height: 740, transform: `perspective(2000px) rotateY(${-10 + l * 6}deg) rotateX(4deg)`, opacity: o }}>
        <Glass x={0} y={0} w={1200} h={740} r={36}>
          <div style={{ position: "absolute", left: 40, top: 40, display: "flex", gap: 14 }}>{[0, 1, 2].map((i) => <div key={i} style={{ width: 14, height: 14, borderRadius: 7, background: "rgba(255,255,255,0.4)" }} />)}</div>
          {/* schedule column */}
          <div style={{ position: "absolute", left: 40, top: 100, width: 330, display: "flex", flexDirection: "column", gap: 16 }}>
            {[0, 1, 2, 3, 4].map((i) => { const p = out3(l * 4 - i * 0.3); return (
              <div key={i} style={{ height: 92, borderRadius: 16, background: i === 1 ? `linear-gradient(135deg, ${CY}aa, ${BL}aa)` : "rgba(255,255,255,0.1)", transform: `translateX(${(1 - p) * -40}px)`, opacity: p, display: "flex", alignItems: "center", gap: 14, padding: 18 }}>
                <Glyph k={["cal", "phone", "mail", "doc", "check"][i]} s={34} /><div style={{ display: "flex", flexDirection: "column", gap: 8 }}><Bar w={150} /><Bar w={90} o={0.5} h={8} /></div></div>); })}
          </div>
          {/* chart */}
          <svg width="460" height="300" style={{ position: "absolute", left: 410, top: 100 }}>
            {[0, 1, 2, 3].map((i) => <line key={i} x1={0} x2={460} y1={40 + i * 70} y2={40 + i * 70} stroke="rgba(255,255,255,0.12)" />)}
            {[0.35, 0.5, 0.45, 0.62, 0.58, 0.75, 0.9].map((v, i) => <rect key={i} x={20 + i * 62} y={260 - v * 230 * out3(l * 2 - i * 0.1)} width={36} height={v * 230 * out3(l * 2 - i * 0.1)} rx={8} fill={`url(#eg)`} />)}
            <defs><linearGradient id="eg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={CY} /><stop offset="1" stopColor={IN} /></linearGradient></defs>
          </svg>
          {/* KPI tiles */}
          {[0, 1].map((i) => <div key={i} style={{ position: "absolute", left: 410 + i * 240, top: 440, width: 220, height: 130, borderRadius: 20, background: "rgba(255,255,255,0.1)", padding: 20, display: "flex", flexDirection: "column", gap: 14 }}><Bar w={80} o={0.5} h={8} /><Bar w={150 * out3(l * 2)} c={i ? "#9DB8FF" : CY} h={22} /></div>)}
          {/* voice orb */}
          <div style={{ position: "absolute", left: 930, top: 200, width: 220, height: 220 }}>
            <Glow x={110} y={110} r={170} c={CY} o={0.7} />
            <div style={{ position: "absolute", left: 40, top: 40, width: 140, height: 140, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, #fff, ${CY} 30%, ${BL} 70%, ${IN})`, transform: `scale(${1 + 0.06 * Math.sin(t * 9)})`, boxShadow: `0 0 60px ${CY}` }} />
          </div>
          <div style={{ position: "absolute", left: 900, top: 470, display: "flex", gap: 6, alignItems: "center", height: 120 }}>
            {Array.from({ length: 24 }, (_, i) => <div key={i} style={{ width: 7, height: 12 + Math.abs(Math.sin(t * 8 + i * 0.6) * Math.sin(t * 2 + i * 0.3)) * 100, borderRadius: 4, background: `linear-gradient(180deg, #fff, ${CY})` }} />)}
          </div>
        </Glass>
      </div>
    </>
  );
};
const S_Meta: React.FC<SP> = ({ l, t }) => {
  const feed = (t * 160) % 300;
  const cards = [["#3FE0F0", "#4B3FD0"], ["#FF8BC2", "#7A5CFF"], ["#2BD4A4", "#2B5BE0"], ["#FFC46B", "#E0507A"], ["#8FB8FF", "#3F2FB0"]];
  const o = out3(l * 2.5);
  return (
    <>
      {/* phone with content feed */}
      <div style={{ position: "absolute", left: 640, top: 90, width: 400, height: 860, borderRadius: 56, background: "#0b0f2a", border: "10px solid #1c2350", boxShadow: `0 40px 90px rgba(0,0,30,0.6), 0 0 70px ${CY}33`, overflow: "hidden", opacity: o, transform: `perspective(1800px) rotateY(12deg) translateY(${(1 - o) * 60}px)` }}>
        <div style={{ position: "absolute", left: 18, right: 18, top: 30 - feed }}>
          {[...cards, ...cards].map(([a, b], i) => (
            <div key={i} style={{ height: 280, marginBottom: 20, borderRadius: 26, background: `linear-gradient(135deg, ${a}, ${b})`, position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", left: -40, top: 60, width: 220, height: 220, borderRadius: "50%", background: "#ffffff33" }} />
              <div style={{ position: "absolute", left: 20, bottom: 20, display: "flex", gap: 10 }}><Glyph k="heart" s={30} /><Bar w={120} c="#ffffffaa" /></div>
            </div>
          ))}
        </div>
      </div>
      {/* hearts drifting */}
      {Array.from({ length: 10 }, (_, i) => { const p = ((t * 0.6 + rnd(i)) % 1); return <div key={i} style={{ position: "absolute", left: 1000 + rnd(i + 3) * 160, top: 760 - p * 560, opacity: (1 - p) * o, transform: `scale(${0.6 + rnd(i) * 0.8})` }}><Glyph k="heart" s={40} c={i % 2 ? "#FF7EB6" : CY} /></div>; })}
      {/* leads funnel → chat bubbles */}
      <svg style={{ position: "absolute", left: 1150, top: 250, opacity: o }} width="260" height="520"><path d="M0 0 H260 L170 300 V520 H90 V300 Z" fill="url(#fn)" stroke={`${CY}99`} strokeWidth={2} /><defs><linearGradient id="fn" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={CY} stopOpacity="0.35" /><stop offset="1" stopColor={IN} stopOpacity="0.15" /></linearGradient></defs></svg>
      {Array.from({ length: 14 }, (_, i) => { const p = ((t * 0.7 + i / 14) % 1); const x = 1280 + (rnd(i) - 0.5) * 240 * (1 - cl(p * 1.7)); const y = 240 + p * 560; return <div key={"d" + i} style={{ position: "absolute", left: x - 7, top: y, width: 14, height: 14, borderRadius: 7, background: "#fff", boxShadow: `0 0 14px ${CY}`, opacity: o }} />; })}
      {[0, 1, 2].map((i) => { const p = out3(((l * 3) % 1.5) - i * 0.2); return <Glass key={"b" + i} x={1470} y={330 + i * 150} w={300} h={110} o={p * o} style={{ background: i % 2 ? "linear-gradient(135deg,#25C6A0aa,#167A8Aaa)" : undefined }}><div style={{ padding: 22, display: "flex", gap: 16, alignItems: "center" }}><Glyph k={i === 2 ? "check" : "chat"} s={40} /><div style={{ display: "flex", flexDirection: "column", gap: 10 }}><Bar w={170} /><Bar w={110} o={0.5} /></div></div></Glass>; })}
      {/* ad cards left */}
      {[0, 1].map((i) => <Glass key={"a" + i} x={170 + i * 60} y={260 + i * 280} w={360} h={240} o={out3(l * 3 - i * 0.3)} style={{ transform: `rotate(${-6 + i * 8}deg)` }}><div style={{ position: "absolute", inset: 16, borderRadius: 16, background: `linear-gradient(135deg, ${cards[i + 2][0]}, ${cards[i + 2][1]})` }} /></Glass>)}
    </>
  );
};
const S_Growth: React.FC<SP> = ({ l, t }) => {
  const k = out3(l * 1.6);
  const pts = Array.from({ length: 12 }, (_, i) => [180 + i * 140, 860 - (i * i * 4.4 + i * 18 + Math.sin(i) * 20) * k]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"} ${x} ${y}`).join(" ");
  return (
    <>
      {Array.from({ length: 12 }, (_, i) => <div key={i} style={{ position: "absolute", left: 160 + i * 140, top: 860 - (60 + i * 46) * k, width: 70, height: (60 + i * 46) * k, borderRadius: "14px 14px 0 0", background: `linear-gradient(180deg, ${CY}aa, ${IN}33)`, border: `1px solid ${CY}55` }} />)}
      <svg style={{ position: "absolute", left: 0, top: 0 }} width="1920" height="1080"><path d={d} fill="none" stroke="#fff" strokeWidth={6} style={{ filter: `drop-shadow(0 0 14px ${CY})` }} /></svg>
      <div style={{ position: "absolute", left: pts[11][0] - 20, top: pts[11][1] - 20, width: 40, height: 40, borderRadius: 20, background: "#fff", boxShadow: `0 0 40px ${CY}` }} />
      {[0, 1, 2].map((i) => <div key={"r" + i} style={{ position: "absolute", left: 1460 - (80 + i * 70), top: 280 - (80 + i * 70), width: (80 + i * 70) * 2, height: (80 + i * 70) * 2, borderRadius: "50%", border: `3px solid ${i === 0 ? CY : "#8FB8FF"}`, opacity: (0.7 - i * 0.18) * k, transform: `scale(${0.9 + 0.1 * Math.sin(t * 3 - i)})` }} />)}
      <Core x={960} y={540} s={0.3 + ez((l - 0.6) / 0.4) * 1.1} t={t} o={ez((l - 0.55) / 0.3)} />
    </>
  );
};
const SCENES: React.FC<SP>[] = [S_Core, S_Integrate, S_Personal, S_Workforce, S_Workflow, S_Exec, S_Meta, S_Growth];

/* ------------------------------------------------------------ composition */
export const HeroCine: React.FC = () => {
  const f = useCurrentFrame(); const { width, height } = useVideoConfig();
  const T = (f / FPS_C) % LOOP_C;
  const wide = width / height > 1;
  const scale = wide ? width / 1920 : width / 1080 * 0.95;
  // background: site gradient teal → royal blue → indigo, slowly breathing
  const bgShift = Math.sin((T / LOOP_C) * TAU) * 6;
  const stage = (idx: number) => {
    const a = idx * SCENE, l = (T - a) / SCENE;
    const fadeIn = cl((T - a + 0.35) / 0.5), fadeOut = cl((a + SCENE + 0.15 - T) / 0.5);
    const o = Math.min(fadeIn, fadeOut);
    if (o <= 0.001) return null;
    const Comp = SCENES[idx];
    const z = 1.06 - 0.06 * ez(cl(l)) + (1 - fadeOut) * 0.12;  // slow dolly in, push through on exit
    return (
      <div key={idx} style={{ position: "absolute", left: "50%", top: "50%", width: 1920, height: 1080, marginLeft: -960, marginTop: -540, opacity: o,
        transform: `scale(${scale * z})`, filter: fadeOut < 1 ? `blur(${(1 - fadeOut) * 6}px)` : fadeIn < 1 ? `blur(${(1 - fadeIn) * 6}px)` : undefined }}>
        <Comp l={l} t={T} />
      </div>
    );
  };
  // light sweep at each transition
  const sweepP = ((T + 0.35) % SCENE) / 0.7;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${118 + bgShift}deg, #1FB5C9 0%, #1E7FD8 32%, #1A3FB8 58%, #12207A 80%, ${DEEP} 100%)`, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 30% 20%, rgba(120,240,255,0.35), transparent 55%), radial-gradient(ellipse at 80% 90%, rgba(75,63,208,0.55), transparent 60%)" }} />
      <AbsoluteFill><Particles T={T} W={width} H={height} pull={0} /></AbsoluteFill>
      {SCENES.map((_, i) => stage(i))}
      {sweepP < 1 && <AbsoluteFill style={{ background: `linear-gradient(105deg, transparent ${sweepP * 140 - 40}%, rgba(200,250,255,0.22) ${sweepP * 140 - 20}%, transparent ${sweepP * 140}%)`, mixBlendMode: "screen" }} />}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(3,8,40,0.55) 100%)" }} />
      <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.07, mixBlendMode: "overlay" }}><filter id="gn"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={f % 6} /></filter><rect width="100%" height="100%" filter="url(#gn)" /></svg>
    </AbsoluteFill>
  );
};
