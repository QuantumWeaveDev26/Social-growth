import React from "react";
import type { CourtKind } from "./Courts";

/**
 * Animated stick-figure players drawn in the court's own coordinate space (viewBox 0 0 100 160, slice), so they sit
 * on top of a <Court/>. Side-view figures, rallying / passing / batting depending on the sport.
 */
const D = Math.PI / 180;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ez = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const pt = (x: number, y: number, a: number, l: number): [number, number] => [x + Math.sin(a * D) * l, y + Math.cos(a * D) * l];

type Pose = { lean: number; a1: number; a2: number; b1: number; b2: number; h1: number; k1: number; h2: number; k2: number };
type Gear = "racket" | "shuttle" | "paddle" | "bat" | "none";

const Figure: React.FC<{ x: number; y: number; f: 1 | -1; s?: number; p: Pose; jersey: string; gear: Gear; hop?: number }> = ({ x, y, f, s = 1, p, jersey, gear, hop = 0 }) => {
  const T = 9, UA = 5, FA = 5, TH = 6.2, SH = 6.2;
  // build in local coords (hip at 0,0, facing +x), then mirror/scale
  const legLen = TH + SH;
  const hip: [number, number] = [0, -legLen + 0.8 - hop];
  const neck: [number, number] = [hip[0] + Math.sin(p.lean * D) * T, hip[1] - Math.cos(p.lean * D) * T];
  const head: [number, number] = [neck[0] + Math.sin(p.lean * D) * 3.4, neck[1] - Math.cos(p.lean * D) * 3.4];
  const e1 = pt(neck[0], neck[1], p.a1, UA), h1 = pt(e1[0], e1[1], p.a1 + p.a2, FA);
  const e2 = pt(neck[0], neck[1], p.b1, UA), h2 = pt(e2[0], e2[1], p.b1 + p.b2, FA);
  const kA = pt(hip[0], hip[1], p.h1, TH), fA = pt(kA[0], kA[1], p.h1 + p.k1, SH);
  const kB = pt(hip[0], hip[1], p.h2, TH), fB = pt(kB[0], kB[1], p.h2 + p.k2, SH);
  const ga = p.a1 + p.a2; // gear continues the forearm
  const P = (q: [number, number]) => `${q[0]},${q[1]}`;
  const limb = { fill: "none", stroke: "#fff", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  let gearEl: React.ReactNode = null;
  if (gear === "bat") { const g = pt(h1[0], h1[1], ga, 10); gearEl = <line x1={h1[0]} y1={h1[1]} x2={g[0]} y2={g[1]} stroke="#F2D29B" strokeWidth={2.2} strokeLinecap="round" />; }
  if (gear === "racket" || gear === "shuttle" || gear === "paddle") {
    const L = gear === "paddle" ? 3 : gear === "shuttle" ? 6.5 : 5.5; const r = gear === "paddle" ? 2.6 : gear === "shuttle" ? 2.1 : 2.6;
    const g = pt(h1[0], h1[1], ga, L), c = pt(h1[0], h1[1], ga, L + r);
    gearEl = <><line x1={h1[0]} y1={h1[1]} x2={g[0]} y2={g[1]} stroke="#222" strokeWidth={0.9} strokeLinecap="round" />
      <ellipse cx={c[0]} cy={c[1]} rx={r * 0.8} ry={r} transform={`rotate(${-ga} ${c[0]} ${c[1]})`} fill={gear === "paddle" ? "#FF7A1A" : "#ffffff55"} stroke={gear === "paddle" ? "#C65200" : "#222"} strokeWidth={0.6} /></>;
  }
  return (
    <g transform={`translate(${x} ${y}) scale(${f * s} ${s})`}>
      <ellipse cx={0} cy={0.6} rx={5.5} ry={1.4} fill="#0003" />
      <polyline points={`${P(hip)} ${P(kB)} ${P(fB)}`} {...limb} opacity={0.85} />
      <polyline points={`${P(neck)} ${P(e2)} ${P(h2)}`} {...limb} opacity={0.85} />
      <line x1={hip[0]} y1={hip[1]} x2={neck[0]} y2={neck[1]} stroke={jersey} strokeWidth={3.2} strokeLinecap="round" />
      <polyline points={`${P(hip)} ${P(kA)} ${P(fA)}`} {...limb} />
      <polyline points={`${P(neck)} ${P(e1)} ${P(h1)}`} {...limb} />
      {gearEl}
      <circle cx={head[0]} cy={head[1]} r={2.6} fill="#fff" />
      <path d={`M ${head[0] - 2.6} ${head[1] - 0.2} A 2.6 2.6 0 0 1 ${head[0] + 2.6} ${head[1] - 0.2} Z`} fill={jersey} />
    </g>
  );
};

/** Running legs + arms for a given phase w and intensity m (0 standing, 1 sprinting). */
const run = (w: number, m: number, lean = 8): Pose => {
  const sw = Math.sin(w) * 34 * m;
  return { lean: lean * m + 2, a1: -sw * 0.8 + 10, a2: 70, b1: sw * 0.8 + 10, b2: 70, h1: sw, k1: -Math.max(0, Math.cos(w)) * 50 * m - 6, h2: -sw, k2: -Math.max(0, -Math.cos(w)) * 50 * m - 6 };
};
/** Swing: dt is time from the hit (negative before). */
const swingArm = (dt: number, over = false) => {
  const k = ez(cl((dt + 0.22) / 0.4));
  const back = over ? 200 : -70, fwd = over ? 40 : 110;
  const a1 = Math.abs(dt) < 0.45 ? lerp(back, fwd, k) : over ? 150 : 40;
  return { a1, a2: Math.abs(dt) < 0.45 ? lerp(30, -10, k) : over ? 20 : 50 };
};

const BALL: Record<CourtKind, { c: string; r: number }> = {
  tennis: { c: "#E4F75A", r: 1.5 }, pickleball: { c: "#FFE14A", r: 1.6 }, badminton: { c: "#fff", r: 1.3 },
  football: { c: "#fff", r: 2 }, cricket: { c: "#D8262B", r: 1.3 }, basketball: { c: "#F08A24", r: 2 },
};
const Ball: React.FC<{ x: number; y: number; h: number; kind: CourtKind; o?: number }> = ({ x, y, h, kind, o = 1 }) => {
  const b = BALL[kind];
  return (
    <g opacity={o}>
      <ellipse cx={x} cy={y + 0.4} rx={b.r * 1.1} ry={b.r * 0.45} fill="#0003" />
      {kind === "badminton"
        ? <g transform={`translate(${x} ${y - h})`}><path d="M -1.3 -1 L 1.3 -1 L 0.6 1.4 L -0.6 1.4 Z" fill="#fff" stroke="#bbb" strokeWidth={0.3} /><circle cx={0} cy={1.5} r={0.8} fill="#eee" /></g>
        : <circle cx={x} cy={y - h} r={b.r} fill={b.c} stroke={kind === "football" ? "#222" : "#0003"} strokeWidth={kind === "football" ? 0.5 : 0.3} />}
      {kind === "football" && <circle cx={x} cy={y - h} r={0.6} fill="#222" />}
    </g>
  );
};

export const RED_T = "#E0262B", GOLD_T = "#FFB627";

export const Players: React.FC<{ kind: CourtKind; t: number; yA?: number; yB?: number; s?: number; mode?: "play" | "idle"; style?: React.CSSProperties }> = ({ kind, t, yA = 52, yB = 128, s = 1, mode = "play", style }) => {
  const gear: Gear = kind === "tennis" ? "racket" : kind === "badminton" ? "shuttle" : kind === "pickleball" ? "paddle" : kind === "cricket" ? "bat" : "none";
  let body: React.ReactNode;

  if (mode === "idle") {
    // one lonely player waiting on an empty court
    const p = run(0, 0); p.lean = 2 + Math.sin(t * 1.3) * 2; p.a1 = 15 + Math.sin(t * 2) * 4; p.a2 = 40; p.b1 = -10; p.b2 = 20;
    body = <Figure x={50} y={yB} f={Math.sin(t * 0.6) > 0 ? 1 : -1} s={s * 1.2} p={p} jersey={RED_T} gear={gear === "bat" ? "bat" : gear} />;
  } else if (kind === "cricket") {
    const C = 2.4, lt = t % C, cyc = Math.floor(t / C);
    // bowler: run-up 0-0.75, delivery at 0.75
    const bx = lt < 0.75 ? lerp(28, 46, lt / 0.75) : 46 + Math.min(0.4, lt - 0.75) * 10;
    const bp = run(lt * 14, lt < 0.75 ? 1 : cl(1 - (lt - 0.75) * 3));
    if (lt > 0.55 && lt < 1.05) { const k = ez(cl((lt - 0.55) / 0.35)); bp.a1 = lerp(-40, 220, k); bp.a2 = 0; }
    const bowler = <Figure x={bx} y={yA} f={1} s={s} p={bp} jersey={GOLD_T} gear="none" />;
    // batter swings at 1.25
    const bt = run(0, 0); bt.lean = 14; bt.h1 = 18; bt.h2 = -14; bt.k1 = -12; bt.k2 = -6;
    const dt = lt - 1.25; const k = ez(cl((dt + 0.2) / 0.35));
    bt.a1 = Math.abs(dt) < 0.5 ? lerp(-150, 60, k) : -40; bt.a2 = Math.abs(dt) < 0.5 ? lerp(-20, 30, k) : -30;
    bt.b1 = bt.a1 + 10; bt.b2 = bt.a2;
    const batter = <Figure x={47} y={yB} f={1} s={s} p={bt} jersey={RED_T} gear="bat" />;
    let ball: React.ReactNode = null;
    if (lt > 0.78 && lt < 1.25) { const q = (lt - 0.78) / 0.47; const bounce = q < 0.6 ? Math.sin((q / 0.6) * Math.PI) * 10 : Math.sin(((q - 0.6) / 0.4) * Math.PI) * 4; ball = <Ball kind="cricket" x={lerp(52, 50, q)} y={lerp(yA - 2, yB - 2, q)} h={bounce + 6} />; }
    else if (lt >= 1.25 && lt < 2.0) { const q = (lt - 1.25) / 0.75; const dir = rnd(cyc) > 0.5 ? 1 : -1; ball = <Ball kind="cricket" x={50 + dir * q * 55} y={lerp(yB - 2, yA - 30, q)} h={Math.sin(q * Math.PI) * 28 + 6} o={1 - cl((q - 0.8) / 0.2)} />; }
    body = <>{bowler}{batter}{ball}</>;
  } else {
    const P = kind === "badminton" ? 0.8 : kind === "tennis" ? 0.85 : kind === "football" ? 0.9 : 0.7;
    const H = kind === "badminton" ? 30 : kind === "tennis" ? 16 : kind === "pickleball" ? 9 : 1.2;
    const X = (i: number) => 26 + 48 * rnd(i);
    const n = Math.floor(t / P), q = t / P - n;
    const hitterB = n % 2 === 0;
    const y0 = hitterB ? yB : yA, y1 = hitterB ? yA : yB;
    const bx = lerp(X(n), X(n + 1), q), by = lerp(y0, y1, q) - 3, bh = (kind === "football" ? 0 : H * Math.sin(q * Math.PI)) + (kind === "football" ? 0 : 5);
    const reach = kind === "football" ? 3 : 7;
    const player = (isB: boolean) => {
      const f: 1 | -1 = isB ? -1 : 1; // B faces left, A faces right
      const parity = isB ? 0 : 1;
      const prev = n % 2 === parity ? n : n - 1, next = prev + 2;
      const k = ez(cl((t / P - prev) / 2 + 0.15));
      const x = lerp(X(prev), X(next), k) - f * reach;
      const moving = Math.abs(X(next) - X(prev)) / 48;
      const dtPrev = (t / P - prev) * P, dtNext = (t / P - next) * P;
      const dt = Math.abs(dtPrev) < Math.abs(dtNext) ? dtPrev : dtNext;
      const p = run(t * 13 + parity, cl(moving * 1.4 * Math.sin(Math.PI * k) + 0.15));
      if (kind === "football") { // kick with the front leg
        const kk = ez(cl((dt + 0.2) / 0.32)); if (Math.abs(dt) < 0.4) { p.h1 = lerp(-50, 70, kk); p.k1 = lerp(-60, 0, kk); p.a1 = -30; p.b1 = 40; }
      } else {
        const sw = swingArm(dt, kind === "badminton" && !isB); p.a1 = sw.a1; p.a2 = sw.a2;
      }
      return <Figure key={isB ? "B" : "A"} x={x} y={isB ? yB : yA} f={f} s={s} p={p} jersey={isB ? RED_T : GOLD_T} gear={gear} hop={kind === "badminton" && Math.abs(dt) < 0.2 && !isB ? 2.5 * Math.cos(dt * 8) : 0} />;
    };
    body = <>{player(false)}<Ball kind={kind} x={bx} y={by} h={bh} />{player(true)}</>;
  }
  return <svg viewBox="0 0 100 160" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", ...style }}>{body}</svg>;
};
