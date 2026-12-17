import React from "react";
import type { CourtKind } from "./Courts";

/**
 * Animated sports equipment drawn in the court's coordinate space (viewBox 0 0 100 160, slice), laid over a <Court/>.
 * No people: rackets / paddles / bat swing on their own, balls fly with shadow and motion trail.
 */
const D = Math.PI / 180;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ez = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/* ------------------------------------------------------------------ equipment drawings (pivot at handle end, head toward -y) */
const Strings: React.FC<{ id: string; cx: number; cy: number; rx: number; ry: number; gap: number; color: string; w: number }> = ({ id, cx, cy, rx, ry, gap, color, w }) => {
  const xs: number[] = [], ys: number[] = [];
  for (let x = cx - rx; x <= cx + rx; x += gap) xs.push(x);
  for (let y = cy - ry; y <= cy + ry; y += gap) ys.push(y);
  return (
    <g clipPath={`url(#${id})`}>
      {xs.map((x) => <line key={"x" + x} x1={x} y1={cy - ry} x2={x} y2={cy + ry} stroke={color} strokeWidth={w} />)}
      {ys.map((y) => <line key={"y" + y} x1={cx - rx} y1={y} x2={cx + rx} y2={y} stroke={color} strokeWidth={w} />)}
    </g>
  );
};
const Grip: React.FC<{ y0: number; y1: number; w: number; color: string; band?: string }> = ({ y0, y1, w, color, band = "#ffffff30" }) => {
  const n = Math.floor(Math.abs(y1 - y0) / 1.3);
  return <g>
    <rect x={-w / 2} y={y1} width={w} height={y0 - y1} rx={w / 2} fill={color} />
    {Array.from({ length: n }, (_, i) => <line key={i} x1={-w / 2} y1={y1 + 0.8 + i * 1.3} x2={w / 2} y2={y1 + 1.4 + i * 1.3} stroke={band} strokeWidth={0.35} />)}
    <rect x={-w / 2 - 0.15} y={y0 - 0.8} width={w + 0.3} height={0.9} rx={0.3} fill="#111" />
  </g>;
};
export const HEAD: Record<string, number> = { tennis: 17, badminton: 21, pickleball: 12, cricket: 22 };

const Racket: React.FC<{ kind: CourtKind; uid: string }> = ({ kind, uid }) => {
  if (kind === "tennis") return (
    <g>
      <defs><clipPath id={uid + "c"}><ellipse cx={0} cy={-17} rx={5.6} ry={7} /></clipPath></defs>
      <path d="M -1.1 -9 L -4.2 -11.5 M 1.1 -9 L 4.2 -11.5" stroke="#f2f2f2" strokeWidth={1.1} strokeLinecap="round" />
      <ellipse cx={0} cy={-17} rx={6.2} ry={7.6} fill="#ffffff18" />
      <Strings id={uid + "c"} cx={0} cy={-17} rx={6} ry={7.5} gap={1.05} color="#2a2a2a" w={0.22} />
      <ellipse cx={0} cy={-17} rx={6.2} ry={7.6} fill="none" stroke="#f4f4f4" strokeWidth={1.3} />
      <path d="M -6.1 -15 A 6.2 7.6 0 0 1 -3.8 -23" stroke="#E0262B" strokeWidth={1.3} fill="none" strokeLinecap="round" />
      <Grip y0={0} y1={-9} w={2.3} color="#1d1d1d" />
    </g>
  );
  if (kind === "badminton") return (
    <g>
      <defs><clipPath id={uid + "c"}><ellipse cx={0} cy={-21} rx={4} ry={5.2} /></clipPath></defs>
      <line x1={0} y1={-5} x2={0} y2={-15.8} stroke="#14202A" strokeWidth={0.9} />
      <ellipse cx={0} cy={-21} rx={4.4} ry={5.6} fill="#ffffff14" />
      <Strings id={uid + "c"} cx={0} cy={-21} rx={4.2} ry={5.5} gap={0.75} color="#f6f6f6" w={0.18} />
      <ellipse cx={0} cy={-21} rx={4.4} ry={5.6} fill="none" stroke="#14202A" strokeWidth={1.05} />
      <path d="M -4.3 -19.5 A 4.4 5.6 0 0 1 -2.4 -26" stroke="#E0262B" strokeWidth={1.05} fill="none" strokeLinecap="round" />
      <Grip y0={0} y1={-5} w={1.7} color="#1d1d1d" band="#18AFA655" />
    </g>
  );
  if (kind === "pickleball") return (
    <g>
      <defs><linearGradient id={uid + "p"} x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#2fd3c4" /><stop offset="1" stopColor="#0f5f68" /></linearGradient></defs>
      <rect x={-6} y={-19.5} width={12} height={14.5} rx={4.2} fill={`url(#${uid}p)`} stroke="#111" strokeWidth={0.7} />
      <rect x={-4.6} y={-18.2} width={4} height={11} rx={2} fill="#ffffff22" />
      <path d="M -6 -9.5 L 0 -5 L 6 -9.5" fill="none" stroke="#111" strokeWidth={0.4} opacity={0.4} />
      <Grip y0={0} y1={-5.5} w={2.4} color="#222" />
    </g>
  );
  // cricket bat
  return (
    <g>
      <defs><linearGradient id={uid + "b"} x1="0" x2="1"><stop offset="0" stopColor="#E9C88E" /><stop offset="0.55" stopColor="#F7E3B8" /><stop offset="1" stopColor="#C99B5E" /></linearGradient></defs>
      <path d="M -3.4 -8.5 L 3.4 -8.5 L 3.6 -30 Q 3.6 -31.5 2 -31.6 L -2 -31.6 Q -3.6 -31.5 -3.6 -30 Z" fill={`url(#${uid}b)`} stroke="#9c7442" strokeWidth={0.35} />
      <line x1={0} y1={-10} x2={0} y2={-29} stroke="#fff6" strokeWidth={0.7} />
      <rect x={-3.4} y={-12} width={6.8} height={1.1} fill="#E0262B" opacity={0.85} />
      <Grip y0={0} y1={-8.6} w={1.8} color="#151515" band="#E0262B66" />
    </g>
  );
};

const Stumps: React.FC<{ x: number; y: number; s: number; hit?: number }> = ({ x, y, s, hit = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={0} cy={0.6} rx={6} ry={1.2} fill="#0003" />
    {[-3, 0, 3].map((dx, i) => <rect key={dx} x={dx - 0.55} y={-13} width={1.1} height={13} rx={0.5} fill="#F3E2BE" stroke="#b08a55" strokeWidth={0.25} transform={`rotate(${hit * (i - 1) * 6} ${dx} 0)`} />)}
    <rect x={-3.6} y={-13.8 - hit * 4} width={3.4} height={0.8} rx={0.4} fill="#E8CFA0" transform={`rotate(${hit * -30} -2 -13)`} />
    <rect x={0.2} y={-13.8 - hit * 5} width={3.4} height={0.8} rx={0.4} fill="#E8CFA0" transform={`rotate(${hit * 40} 2 -13)`} />
  </g>
);
const Cone: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={0} cy={0.3} rx={3.4} ry={1} fill="#0003" />
    <path d="M -3.2 0 L 3.2 0 L 3.2 -0.8 L -3.2 -0.8 Z" fill="#E25A12" />
    <path d="M -2.6 -0.8 L 2.6 -0.8 L 0.6 -7 L -0.6 -7 Z" fill="#FF7A1A" />
    <path d="M -1.75 -3.4 L 1.75 -3.4 L 1.35 -4.6 L -1.35 -4.6 Z" fill="#fff" />
    <path d="M -2.2 -0.8 L -0.4 -7 L -0.6 -7 L -2.6 -0.8 Z" fill="#ffffff55" />
  </g>
);
const Boot: React.FC<{ x: number; y: number; s?: number; rot?: number; f?: 1 | -1 }> = ({ x, y, s = 1, rot = 0, f = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${f * s} ${s})`}>
    <path d="M -6 -1 C -6 -5, -4 -6.5, -2.5 -6.5 L -1 -6.5 C 0 -4.5, 2 -3.6, 5 -3.2 C 7.2 -2.9, 7.6 -1, 7 0 L -6 0 Z" fill="#fff" stroke="#111" strokeWidth={0.35} />
    <path d="M -6 -1 L 7 -1 L 7 0 L -6 0 Z" fill="#111" />
    <path d="M -2.5 -6.5 C -1 -4, 1 -3, 4 -2.6" fill="none" stroke="#39FF88" strokeWidth={0.8} />
    {[-4.5, -2, 2, 4.8].map((sx) => <rect key={sx} x={sx - 0.4} y={0} width={0.8} height={1} fill="#111" />)}
  </g>
);
const Goal: React.FC<{ x: number; y: number; w: number; ripple?: number }> = ({ x, y, w, ripple = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-w / 2} y={-6} width={w} height={6} fill="#ffffff22" />
    {Array.from({ length: Math.floor(w / 1.6) }, (_, i) => <line key={"v" + i} x1={-w / 2 + i * 1.6} y1={-6 - ripple * Math.sin(i * 0.6) * 0.6} x2={-w / 2 + i * 1.6} y2={0} stroke="#fff9" strokeWidth={0.2} />)}
    {[0, 1, 2, 3].map((j) => <line key={"h" + j} x1={-w / 2} y1={-6 + j * 1.6 + ripple * 0.5} x2={w / 2} y2={-6 + j * 1.6 + ripple * 0.5} stroke="#fff9" strokeWidth={0.2} />)}
    <path d={`M ${-w / 2} 0 L ${-w / 2} -6 L ${w / 2} -6 L ${w / 2} 0`} fill="none" stroke="#fff" strokeWidth={0.9} strokeLinejoin="round" />
  </g>
);

/* ------------------------------------------------------------------ balls */
const BallArt: React.FC<{ kind: CourtKind; uid: string; r: number; spin: number; dir?: number }> = ({ kind, uid, r, spin, dir = 0 }) => {
  if (kind === "badminton") return (
    <g transform={`rotate(${dir})`}>
      <path d={`M ${-r * 1.5} ${-r * 0.4} L ${r * 1.5} ${-r * 0.4} L ${r * 0.55} ${r * 1.6} L ${-r * 0.55} ${r * 1.6} Z`} transform={`translate(0 ${-r * 2.2})`} fill="#ffffffee" stroke="#cfcfcf" strokeWidth={0.18} />
      {[-1, -0.5, 0, 0.5, 1].map((k) => <line key={k} x1={k * r * 1.45} y1={-r * 2.6} x2={k * r * 0.5} y2={-r * 0.6} stroke="#bbb" strokeWidth={0.12} />)}
      <circle cx={0} cy={0} r={r * 0.75} fill="#F1E6D0" stroke="#b9a37b" strokeWidth={0.15} />
      <path d={`M ${-r * 0.75} 0 A ${r * 0.75} ${r * 0.75} 0 0 0 ${r * 0.75} 0`} fill="#18AFA6" opacity={0.9} />
    </g>
  );
  const fills: Record<string, [string, string]> = { tennis: ["#F4FF7A", "#B6CC1C"], pickleball: ["#FFF27A", "#E0B800"], cricket: ["#FF5A52", "#A3141B"], football: ["#ffffff", "#C9CED3"], basketball: ["#FFA24D", "#C25E0E"] };
  const [c0, c1] = fills[kind] ?? fills.tennis;
  return (
    <g>
      <defs>
        <radialGradient id={uid + "g"} cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor={c0} /><stop offset="1" stopColor={c1} /></radialGradient>
        <clipPath id={uid + "k"}><circle cx={0} cy={0} r={r} /></clipPath>
      </defs>
      <circle cx={0} cy={0} r={r} fill={`url(#${uid}g)`} />
      <g clipPath={`url(#${uid}k)`} transform={`rotate(${spin})`}>
        {kind === "tennis" && <><path d={`M ${-r} ${-r * 0.4} C ${-r * 0.3} ${-r * 0.2}, ${-r * 0.3} ${r * 0.6}, ${-r * 0.6} ${r}`} stroke="#fff" strokeWidth={r * 0.16} fill="none" /><path d={`M ${r} ${r * 0.4} C ${r * 0.3} ${r * 0.2}, ${r * 0.3} ${-r * 0.6}, ${r * 0.6} ${-r}`} stroke="#fff" strokeWidth={r * 0.16} fill="none" /></>}
        {kind === "pickleball" && [[0, 0], [-0.5, -0.45], [0.5, -0.45], [-0.55, 0.4], [0.5, 0.45], [0, -0.85], [0, 0.85], [-0.9, 0], [0.9, 0]].map(([a, b], i) => <circle key={i} cx={a * r} cy={b * r} r={r * 0.16} fill="#8a6d00" opacity={0.55} />)}
        {kind === "cricket" && <><line x1={-r} y1={0} x2={r} y2={0} stroke="#fff" strokeWidth={r * 0.14} /><line x1={-r} y1={-r * 0.16} x2={r} y2={-r * 0.16} stroke="#ffffffaa" strokeWidth={r * 0.05} strokeDasharray={`${r * 0.12} ${r * 0.1}`} /><line x1={-r} y1={r * 0.16} x2={r} y2={r * 0.16} stroke="#ffffffaa" strokeWidth={r * 0.05} strokeDasharray={`${r * 0.12} ${r * 0.1}`} /></>}
        {kind === "football" && <><path d={`M 0 ${-r * 0.35} L ${r * 0.33} ${-r * 0.1} L ${r * 0.2} ${r * 0.3} L ${-r * 0.2} ${r * 0.3} L ${-r * 0.33} ${-r * 0.1} Z`} fill="#111" />
          {[0, 72, 144, 216, 288].map((a) => <path key={a} transform={`rotate(${a})`} d={`M ${-r * 0.22} ${-r * 0.95} L ${r * 0.22} ${-r * 0.95} L ${r * 0.12} ${-r * 0.7} L ${-r * 0.12} ${-r * 0.7} Z`} fill="#111" />)}
          {[0, 72, 144, 216, 288].map((a) => <line key={"l" + a} transform={`rotate(${a})`} x1={0} y1={-r * 0.35} x2={0} y2={-r * 0.7} stroke="#555" strokeWidth={r * 0.05} />)}</>}
      </g>
      <ellipse cx={-r * 0.35} cy={-r * 0.4} rx={r * 0.3} ry={r * 0.18} fill="#fff" opacity={0.45} transform={`rotate(-30 ${-r * 0.35} ${-r * 0.4})`} />
    </g>
  );
};
const BR: Record<string, number> = { tennis: 1.6, pickleball: 1.75, badminton: 1.45, football: 2.9, cricket: 1.45, basketball: 2.2 };

/** A ball in flight: shadow on the ground, trail, ball lifted by h. */
const Flight: React.FC<{ kind: CourtKind; uid: string; pos: (t: number) => { x: number; y: number; h: number; o?: number }; t: number; s: number }> = ({ kind, uid, pos, t, s }) => {
  const p = pos(t); const r = BR[kind] * s; if ((p.o ?? 1) <= 0) return null;
  const trail = [0.035, 0.07, 0.105, 0.14].map((d) => pos(t - d));
  const dir = Math.atan2((p.y - p.h) - (trail[0].y - trail[0].h), p.x - trail[0].x) / D + 90;
  return (
    <g opacity={p.o ?? 1}>
      <ellipse cx={p.x + p.h * 0.25} cy={p.y + 0.5} rx={r * (1.1 - Math.min(0.5, p.h / 60))} ry={r * 0.45} fill="#0000004d" />
      {trail.map((q, i) => <circle key={i} cx={q.x} cy={q.y - q.h} r={r * (0.85 - i * 0.15)} fill="#ffffff" opacity={0.22 - i * 0.05} />)}
      <g transform={`translate(${p.x} ${p.y - p.h})`}><BallArt kind={kind} uid={uid} r={r} spin={t * 720} dir={kind === "badminton" ? dir : 0} /></g>
    </g>
  );
};

/** A racket/paddle/bat that swings about its handle. base = 0 points up (head at -y), 180 points down. */
const Swinger: React.FC<{ kind: CourtKind; uid: string; x: number; y: number; ang: number; s: number }> = ({ kind, uid, x, y, ang, s }) => (
  <g transform={`translate(${x} ${y}) rotate(${ang}) scale(${s})`}>
    <g transform="translate(1.2 1.8)" opacity={0.35} style={{ filter: "blur(0.6px)" }}><g style={{ filter: "brightness(0)" }}><Racket kind={kind} uid={uid + "sh"} /></g></g>
    <Racket kind={kind} uid={uid} />
  </g>
);
const swing = (dt: number, flip: number) => { // dt: seconds from contact
  const k = ez(cl((dt + 0.2) / 0.38));
  return Math.abs(dt) < 0.45 ? flip * lerp(-58, 42, k) : flip * (dt > 0 ? lerp(42, -18, ez(cl((dt - 0.45) / 0.3))) : -18);
};

export const Gear: React.FC<{ kind: CourtKind; t: number; yA?: number; yB?: number; s?: number; mode?: "play" | "idle"; style?: React.CSSProperties }> = ({ kind, t, yA = 52, yB = 128, s = 1, mode = "play", style }) => {
  const uid = "g" + React.useId().replace(/[^a-zA-Z0-9]/g, "");
  let body: React.ReactNode;

  if (mode === "idle") {
    const roll = Math.sin(t * 0.8) * 2;
    body = kind === "football"
      ? <><g transform={`translate(${52 + roll} ${yB - 2 * s})`}><BallArt kind={kind} uid={uid} r={BR.football * s} spin={roll * 30} /></g></>
      : kind === "cricket"
        ? <><Stumps x={50} y={yB} s={s} /><g transform={`translate(${60 + roll} ${yB - 1.5 * s})`}><BallArt kind={kind} uid={uid} r={BR.cricket * s} spin={roll * 30} /></g></>
        : <><g transform={`translate(44 ${yB}) rotate(${-72 + Math.sin(t) * 1.5}) scale(${s})`}><Racket kind={kind} uid={uid + "r"} /></g>
          <g transform={`translate(${60 + roll} ${yB - 3 * s})`}><BallArt kind={kind} uid={uid} r={BR[kind] * s} spin={roll * 30} dir={kind === "badminton" ? 70 : 0} /></g></>;
  } else if (kind === "cricket") {
    const C = 2.2, lt = ((t % C) + C) % C, cyc = Math.floor(t / C);
    const side = rnd(cyc) > 0.5 ? 1 : -1;
    const pos = (tt: number) => {
      const l = ((tt % C) + C) % C;
      if (l < 0.3) return { x: 50, y: yA - 2, h: 8, o: l / 0.3 };
      if (l < 1.0) { const q = (l - 0.3) / 0.7; const h = q < 0.62 ? Math.sin((q / 0.62) * Math.PI) * 9 : Math.sin(((q - 0.62) / 0.38) * Math.PI) * 4; return { x: lerp(50, 49, q), y: lerp(yA - 2, yB - 9 * s, q), h: h + 1.5 }; }
      const q = (l - 1.0) / 0.9; return { x: 49 + side * q * 70, y: lerp(yB - 9 * s, yA - 40, q), h: Math.sin(q * Math.PI) * 30 + 2, o: 1 - cl((q - 0.75) / 0.25) };
    };
    const ang = 180 - 30 + swing(lt - 1.0, -1) * 1.4;
    body = <>
      <Stumps x={50} y={yA} s={s * 0.9} />
      <Stumps x={50} y={yB} s={s} />
      <Swinger kind="cricket" uid={uid + "b"} x={50 + 7 * s} y={yB - 34 * s} ang={ang} s={s} />
      <Flight kind="cricket" uid={uid} pos={pos} t={t} s={s} />
    </>;
  } else if (kind === "football") {
    const C = 3.2, lt = ((t % C) + C) % C, cyc = Math.floor(t / C);
    const cones = [0, 1, 2, 3].map((i) => ({ x: i % 2 ? 62 : 38, y: lerp(yB, yA + 12, i / 3) }));
    const goalY = Math.max(10, yA - 26);
    const way = [{ x: 50, y: yB + 10 }, { x: 52, y: lerp(yB, yA + 12, 1 / 6) }, { x: 48, y: lerp(yB, yA + 12, 0.5) }, { x: 52, y: lerp(yB, yA + 12, 5 / 6) }, { x: 50, y: yA + 6 }];
    const pos = (tt: number) => {
      const l = ((tt % C) + C) % C;
      if (l < 2.0) { const q = l / 2.0 * 4; const i = Math.min(3, Math.floor(q)); const k = ez(q - i); const a = way[i], b = way[i + 1]; return { x: lerp(a.x, b.x, k) + Math.sin(q * Math.PI) * 9 * (i % 2 ? -1 : 1), y: lerp(a.y, b.y, k), h: Math.abs(Math.sin(q * Math.PI * 2)) * 1.2 }; }
      if (l < 2.6) { const q = (l - 2.0) / 0.6; const tx = 50 + (rnd(cyc) - 0.5) * 18; return { x: lerp(50, tx, q), y: lerp(yA + 6, goalY - 3, q), h: Math.sin(q * Math.PI) * 6 }; }
      const q = (l - 2.6) / 0.6; return { x: 50 + (rnd(cyc) - 0.5) * 18, y: goalY - 3, h: 0, o: 1 - q };
    };
    void lt; void cones; // ball and court only
    body = <Flight kind="football" uid={uid} pos={pos} t={t} s={s * 1.1} />;
  } else {
    const P = kind === "badminton" ? 0.85 : kind === "tennis" ? 0.85 : 0.7;
    const H = kind === "badminton" ? 32 : kind === "tennis" ? 16 : 9;
    const X = (i: number) => 33 + 34 * rnd(i);
    const head = HEAD[kind] * s * (kind === "badminton" ? 1.15 : 1);
    const pos = (tt: number) => {
      const n = Math.floor(tt / P), q = tt / P - n;
      const fromB = n % 2 === 0;
      const y0 = fromB ? yB - head * 0.15 : yA + head * 0.15, y1 = fromB ? yA + head * 0.15 : yB - head * 0.15;
      const h = kind === "badminton" ? H * Math.sin(q * Math.PI) + 4 : (q < 0.68 ? H * Math.sin((q / 0.68) * Math.PI) : H * 0.3 * Math.sin(((q - 0.68) / 0.32) * Math.PI)) + 4;
      return { x: lerp(X(n), X(n + 1), q), y: lerp(y0, y1, q), h };
    };
    const n = Math.floor(t / P);
    const tool = (isB: boolean) => {
      const parity = isB ? 0 : 1;
      const prev = n % 2 === parity ? n : n - 1, next = prev + 2;
      const k = ez(cl((t / P - prev) / 2 + 0.15));
      const hx = lerp(X(prev), X(next), k);
      const dtPrev = (t / P - prev) * P, dtNext = (t / P - next) * P;
      const dt = Math.abs(dtPrev) < Math.abs(dtNext) ? dtPrev : dtNext;
      const base = isB ? 0 : 180;
      const ang = base + swing(dt, isB ? 1 : -1);
      // pivot sits so the head passes through the contact point at swing angle ≈ 0
      const py = isB ? yB + head * 0.85 : yA - head * 0.85;
      return <Swinger key={isB ? "B" : "A"} kind={kind} uid={uid + (isB ? "B" : "A")} x={hx} y={py} ang={ang} s={kind === "badminton" ? s * 1.15 : s} />;
    };
    body = <>{tool(false)}<Flight kind={kind} uid={uid} pos={pos} t={t} s={s} />{tool(true)}</>;
  }
  return <svg viewBox="0 0 100 160" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", ...style }}>{body}</svg>;
};

/** Large floating equipment hero (gear + ball) for title / CTA scenes. */
export const HeroGear: React.FC<{ kind: CourtKind; t: number; enter: number; size: number; style?: React.CSSProperties }> = ({ kind, t, enter, size, style }) => {
  const uid = "h" + React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const e = cl(enter);
  const wob = Math.sin(t * 1.6) * 6;
  const bob = Math.sin(t * 2.2) * 1.2;
  const orbit = t * 2.4;
  const bx = Math.cos(orbit) * 13, by = -18 + Math.sin(orbit) * 5 - Math.abs(Math.sin(t * 3.2)) * 6;
  const r = { tennis: 4.2, pickleball: 4.4, badminton: 3, football: 6, cricket: 4, basketball: 6 }[kind];
  const gear = kind === "football"
    ? null
    : kind === "cricket"
      ? <><g transform="translate(13 12)"><Stumps x={0} y={0} s={1.4} /></g><g transform={`translate(-6 ${14 + bob}) rotate(${28 + wob}) scale(1.25)`}><Racket kind="cricket" uid={uid + "r"} /></g></>
      : <g transform={`translate(-2 ${16 + bob}) rotate(${-24 + wob}) scale(${kind === "pickleball" ? 2 : 1.45})`}><Racket kind={kind} uid={uid + "r"} /></g>;
  return (
    <svg viewBox="-21 -31 42 46" style={{ width: size, height: size, overflow: "visible", opacity: e, transform: `scale(${0.6 + 0.4 * e}) rotate(${(1 - e) * -20}deg)`, filter: "drop-shadow(0 18px 22px #0003)", ...style }}>
      {gear}
      {kind === "football"
        ? (() => { const hop = Math.abs(Math.sin(t * 3.2)); return <>
            <ellipse cx={0} cy={9} rx={9 - hop * 3} ry={2 - hop * 0.6} fill="#0000002a" />
            <g transform={`translate(0 ${-1 - hop * 14})`}><BallArt kind={kind} uid={uid} r={10} spin={t * 260} /></g></>; })()
        : <g transform={`translate(${bx} ${by})`}><BallArt kind={kind} uid={uid} r={r} spin={t * 400} dir={kind === "badminton" ? Math.cos(orbit) * 40 : 0} /></g>}
    </svg>
  );
};
