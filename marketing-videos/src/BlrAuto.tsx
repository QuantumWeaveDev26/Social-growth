import React from "react";
import { AbsoluteFill, Audio, Img, interpolate, spring, staticFile, useCurrentFrame, Easing } from "remotion";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/800.css";

/** "What we do" — a Bengaluru auto drives past Quantum Weave AI's service shops. 1080x1920, 18 s. */
export const FPS_B = 30;
export const DURATION_B = 18 * FPS_B;
const SANS = "'Plus Jakarta Sans', sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ez = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const SHOP_W = 1080;

type Shop = { name: string; tag: string; wall: string; trim: string; icon: string };
const SHOPS: Shop[] = [
  { name: "Meta Ads", tag: "PLAN · TARGET · OPTIMIZE · GROW", wall: "#F3D9B1", trim: "#B5651D", icon: "meta" },
  { name: "Lead Generation", tag: "FIND · QUALIFY · CONVERT", wall: "#CFE3D3", trim: "#2F6B4F", icon: "magnet" },
  { name: "AI Automation", tag: "CALLS · EMAIL · FOLLOW-UPS", wall: "#D7DDF0", trim: "#3B4F8C", icon: "chip" },
  { name: "WhatsApp Marketing", tag: "BROADCAST · CHAT · CLOSE", wall: "#F6C9B6", trim: "#A2472B", icon: "chat" },
  { name: "Content & Reels", tag: "SHOOT · EDIT · POST", wall: "#F1E3A3", trim: "#8A6A10", icon: "reel" },
  { name: "Quantum Weave AI", tag: "", wall: "#FBF7EF", trim: "#18AFA6", icon: "qw" },
];

/* ---------------------------------------------------------------- camera: hold on each shop, glide to the next */
const T_IN = 0.7, HOLD = 1.55, MOVE = 0.95, SEG = HOLD + MOVE;
const camPos = (t: number) => { // in shop units
  if (t < T_IN) return -0.55 + 0.55 * ez(t / T_IN);
  const k = (t - T_IN) / SEG; const i = Math.floor(k); const r = (k - i) * SEG;
  if (i >= 5) return 5;
  const creep = 0.06 * Math.min(r, HOLD) / HOLD;
  return r < HOLD ? i + creep : i + 0.06 + 0.94 * ez((r - HOLD) / MOVE);
};
const ARRIVE = T_IN + 5 * SEG; // reaches the QW office

/* ---------------------------------------------------------------- icons */
const Icon: React.FC<{ k: string; c: string }> = ({ k, c }) => {
  if (k === "meta") return <path d="M10 40 C10 15, 30 15, 45 40 C60 65, 80 65, 80 40 C80 15, 60 15, 45 40 C30 65, 10 65, 10 40 Z" fill="none" stroke={c} strokeWidth={9} strokeLinejoin="round" />;
  if (k === "magnet") return <><path d="M18 10 L18 42 A27 27 0 0 0 72 42 L72 10" fill="none" stroke={c} strokeWidth={15} /><rect x={10} y={6} width={16} height={12} fill="#ddd" /><rect x={64} y={6} width={16} height={12} fill="#ddd" /></>;
  if (k === "chip") return <><rect x={22} y={18} width={46} height={46} rx={8} fill={c} />{[0, 1, 2].map((i) => <g key={i}><line x1={30 + i * 15} y1={6} x2={30 + i * 15} y2={18} stroke={c} strokeWidth={5} /><line x1={30 + i * 15} y1={64} x2={30 + i * 15} y2={76} stroke={c} strokeWidth={5} /></g>)}<text x={45} y={50} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={20} fill="#fff">AI</text></>;
  if (k === "chat") return <><path d="M12 14 H78 V56 H38 L22 70 V56 H12 Z" fill="#25A35A" /><circle cx={30} cy={35} r={5} fill="#fff" /><circle cx={45} cy={35} r={5} fill="#fff" /><circle cx={60} cy={35} r={5} fill="#fff" /></>;
  if (k === "reel") return <><rect x={10} y={22} width={52} height={40} rx={8} fill={c} /><path d="M62 34 L80 24 V60 L62 50 Z" fill={c} /><path d="M30 33 L46 42 L30 51 Z" fill="#fff" /></>;
  return null;
};

/* ---------------------------------------------------------------- a Bengaluru shop front (900 x 1000) */
const ShopFront: React.FC<{ s: Shop; lit: number }> = ({ s, lit }) => {
  const isQW = s.icon === "qw";
  return (
    <svg viewBox="0 0 900 1000" width={900} height={1000} style={{ overflow: "visible" }}>
      {/* tiled roof */}
      <path d="M-20 130 L80 20 L820 20 L920 130 Z" fill="#B4472B" />
      {Array.from({ length: 22 }, (_, i) => <line key={i} x1={60 + i * 38} y1={24} x2={10 + i * 42} y2={128} stroke="#8E3420" strokeWidth={5} />)}
      {[50, 85].map((y) => <line key={y} x1={-10} y1={y + 40} x2={910} y2={y + 40} stroke="#9C3A22" strokeWidth={3} opacity={0.6} />)}
      <rect x={70} y={10} width={760} height={16} rx={6} fill="#7A2C18" />
      {/* upper floor */}
      <rect x={20} y={130} width={860} height={360} fill={s.wall} />
      <rect x={20} y={130} width={860} height={22} fill="#0000000d" />
      {[150, 560].map((x) => (
        <g key={x}>
          <path d={`M${x} 450 V250 A95 95 0 0 1 ${x + 190} 250 V450 Z`} fill="#3B2A20" />
          <path d={`M${x + 14} 450 V255 A81 81 0 0 1 ${x + 176} 255 V450 Z`} fill={isQW ? "#9FE3DC" : "#F7D58A"} opacity={0.55 + 0.45 * lit} />
          <line x1={x + 95} y1={175} x2={x + 95} y2={450} stroke="#3B2A20" strokeWidth={8} />
          <line x1={x + 14} y1={320} x2={x + 176} y2={320} stroke="#3B2A20" strokeWidth={8} />
          <rect x={x - 22} y={250} width={26} height={200} fill={s.trim} /><rect x={x + 186} y={250} width={26} height={200} fill={s.trim} />
        </g>
      ))}
      {/* balcony */}
      <rect x={40} y={440} width={820} height={14} fill="#fff" />
      {Array.from({ length: 27 }, (_, i) => <rect key={i} x={50 + i * 30} y={454} width={10} height={34} rx={4} fill="#fff" />)}
      <rect x={40} y={486} width={820} height={12} fill="#fff" />
      {/* bougainvillea */}
      {[[40, 150], [860, 170], [30, 420], [870, 430]].map(([cx, cy], j) => (
        <g key={j}>{Array.from({ length: 14 }, (_, i) => <circle key={i} cx={cx + Math.cos(i * 2.4) * (18 + (i % 4) * 10)} cy={cy + Math.sin(i * 2.4) * (22 + (i % 3) * 12)} r={14 + (i % 3) * 5} fill={i % 3 ? "#D6337A" : "#3E8E41"} />)}</g>
      ))}
      {/* signboard */}
      <rect x={70} y={520} width={760} height={160} rx={16} fill="#2A211B" />
      <rect x={82} y={532} width={736} height={136} rx={10} fill={isQW ? "#0F1B22" : "#FFF8EC"} />
      {isQW
        ? <foreignObject x={82} y={532} width={736} height={136}><div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 18 }}>
            <Img src={staticFile("qw-logo.png")} style={{ height: 92, width: "auto" }} />
            <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 56, color: "#fff", letterSpacing: -1 }}>Quantum Weave <span style={{ color: "#5FE0D6" }}>AI</span></div></div></foreignObject>
        : <>
          <g transform="translate(108 560) scale(1)"><Icon k={s.icon} c={s.trim} /></g>
          <text x={210} y={615} fontFamily={SANS} fontWeight={800} fontSize={s.name.length > 16 ? 54 : 64} fill="#2A211B">{s.name}</text>
          <text x={212} y={652} fontFamily={SANS} fontWeight={600} fontSize={20} letterSpacing={4} fill={s.trim}>{s.tag}</text>
        </>}
      {[200, 450, 700].map((x) => <g key={x}><line x1={x} y1={505} x2={x} y2={520} stroke="#2A211B" strokeWidth={4} /><circle cx={x} cy={515} r={9} fill="#FFE7A3" opacity={0.6 + 0.4 * lit} /></g>)}
      {/* ground floor */}
      <rect x={20} y={680} width={860} height={320} fill={s.wall} />
      {/* awning in Kannada red & yellow */}
      <path d="M60 700 H840 L870 770 H30 Z" fill="#F7C531" />
      {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${60 + i * 78} 700 H${99 + i * 78} L${108 + i * 84} 770 H${30 + i * 84} Z`} fill="#D7262E" />)}
      {Array.from({ length: 21 }, (_, i) => <path key={"sc" + i} d={`M${30 + i * 40} 770 a20 20 0 0 0 40 0`} fill={i % 2 ? "#F7C531" : "#D7262E"} />)}
      {/* glass front + door */}
      <rect x={70} y={800} width={760} height={200} fill="#3B2A20" />
      <rect x={84} y={812} width={300} height={188} fill="#BFE3EA" opacity={0.85} />
      <rect x={516} y={812} width={300} height={188} fill="#BFE3EA" opacity={0.85} />
      <rect x={398} y={812} width={104} height={188} fill="#6B4A33" /><circle cx={486} cy={910} r={6} fill="#F2C94C" />
      <path d="M100 830 L180 830 L120 990" fill="#ffffff55" /><path d="M540 830 L620 830 L560 990" fill="#ffffff55" />
      {!isQW && <g transform="translate(200 860) scale(1.1)" opacity={0.9}><Icon k={s.icon} c={s.trim} /></g>}
      {!isQW && <g transform="translate(630 860) scale(1.1)" opacity={0.9}><Icon k={s.icon} c={s.trim} /></g>}
      {/* plants */}
      {[30, 850].map((x) => <g key={x}><rect x={x - 22} y={950} width={44} height={50} rx={6} fill="#B4472B" />{Array.from({ length: 7 }, (_, i) => <ellipse key={i} cx={x + Math.cos(i) * 22} cy={930 - (i % 3) * 18} rx={16} ry={26} fill={i % 2 ? "#2E7D32" : "#43A047"} transform={`rotate(${i * 25 - 70} ${x} 950)`} />)}</g>)}
    </svg>
  );
};

/* ---------------------------------------------------------------- rain tree */
const Tree: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <svg viewBox="0 0 220 520" width={220 * s} height={520 * s} style={{ overflow: "visible" }}>
    <path d="M100 520 C104 420, 96 340, 108 260 L122 260 C128 340, 120 430, 126 520 Z" fill="#5A3B26" />
    <path d="M110 300 C80 260, 60 240, 40 230 M116 290 C150 250, 170 240, 190 236" stroke="#5A3B26" strokeWidth={12} fill="none" />
    {[[110, 170, 110], [40, 210, 70], [185, 205, 70], [70, 120, 70], [150, 110, 75], [110, 70, 60]].map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} fill={i % 2 ? "#3E7D3A" : "#4F9A45"} />)}
    {[[80, 150], [140, 160], [110, 100], [60, 210], [170, 200]].map(([cx, cy], i) => <circle key={"h" + i} cx={cx} cy={cy} r={18} fill="#66B35A" opacity={0.6} />)}
  </svg>
);

/* ---------------------------------------------------------------- the Bengaluru auto (560 x 440) */
const Auto: React.FC<{ spin: number; bob: number; t: number }> = ({ spin, bob, t }) => {
  const Wheel: React.FC<{ cx: number; cy: number; r: number }> = ({ cx, cy, r }) => (
    <g transform={`translate(${cx} ${cy})`}>
      <circle r={r} fill="#151515" /><circle r={r * 0.62} fill="#BFC5CB" /><circle r={r * 0.5} fill="#8E969E" />
      <g transform={`rotate(${spin})`}>{Array.from({ length: 6 }, (_, i) => <line key={i} x1={0} y1={0} x2={Math.cos((i * Math.PI) / 3) * r * 0.5} y2={Math.sin((i * Math.PI) / 3) * r * 0.5} stroke="#E8EBEE" strokeWidth={4} />)}</g>
      <circle r={r * 0.14} fill="#555" />
    </g>
  );
  return (
    <svg viewBox="0 0 560 440" width={560} height={440} style={{ overflow: "visible" }}>
      <ellipse cx={290} cy={432} rx={260} ry={14} fill="#00000040" />
      <g transform={`translate(0 ${bob})`}>
        {/* canopy (yellow) */}
        <path d="M70 230 C40 150, 60 70, 130 58 L410 50 C430 50, 440 60, 438 80 L436 96 L90 100 C80 140, 84 190, 100 230 Z" fill="#F7C531" />
        <path d="M130 58 L410 50 C430 50, 440 60, 438 80 L436 96 L104 100 C110 76, 116 64, 130 58 Z" fill="#FFD84D" />
        <path d="M86 100 L436 96 L436 112 L90 116 Z" fill="#1A1A1A" />
        {/* rear passenger area */}
        <path d="M96 116 L300 112 L300 250 L104 250 C96 210, 92 160, 96 116 Z" fill="#2B2B2B" />
        <rect x={130} y={175} width={140} height={62} rx={14} fill="#4A3A2E" />
        <rect x={130} y={140} width={22} height={60} rx={8} fill="#4A3A2E" />
        {/* windshield */}
        <path d="M436 112 L470 238 L452 240 L420 116 Z" fill="#1A1A1A" />
        <path d="M424 118 L448 230 L330 234 L330 116 Z" fill="#9FD3E6" opacity={0.35} />
        {/* driver */}
        <g>
          <rect x={330} y={170} width={78} height={92} rx={22} fill="#B58B4C" />
          <rect x={362} y={170} width={10} height={92} fill="#9C7539" />
          <circle cx={346} cy={190} r={4} fill="#5E4520" /><circle cx={346} cy={214} r={4} fill="#5E4520" />
          <path d="M392 186 C420 196, 440 206, 452 214" stroke="#B58B4C" strokeWidth={20} strokeLinecap="round" fill="none" />
          <circle cx={456} cy={214} r={11} fill="#7A4E2D" />
          <rect x={358} y={146} width={26} height={28} fill="#7A4E2D" />
          <ellipse cx={372} cy={128} rx={30} ry={34} fill="#7A4E2D" />
          <path d="M342 118 C342 88, 400 84, 402 116 C396 104, 380 98, 366 100 C354 102, 346 110, 342 118 Z" fill="#141414" />
          <path d="M378 140 C386 134, 398 134, 404 142 C396 140, 388 142, 380 146 Z" fill="#141414" />
          <circle cx={392} cy={122} r={3.5} fill="#141414" />
          <path d="M398 128 L404 134" stroke="#5A3520" strokeWidth={3} />
          <path d="M342 260 L346 320 L410 320 L404 260 Z" fill="#5C4B3A" />
        </g>
        {/* handlebar */}
        <path d="M440 196 L466 232" stroke="#222" strokeWidth={8} strokeLinecap="round" />
        {/* body: black lower with green band */}
        <path d="M60 250 L470 240 C510 238, 540 262, 540 300 L540 330 C540 350, 520 362, 500 362 L80 366 C56 366, 44 350, 46 326 Z" fill="#1E1E1E" />
        <path d="M54 270 L478 262 C500 262, 516 270, 524 282 L52 292 Z" fill="#2E8B57" />
        <path d="M54 292 L524 282 L528 296 L54 306 Z" fill="#F7C531" />
        {/* front nose */}
        <path d="M470 240 C500 230, 540 244, 548 300 L520 300 C514 270, 498 256, 470 256 Z" fill="#2E8B57" />
        <circle cx={540} cy={262} r={13} fill="#FFF3B0" stroke="#333" strokeWidth={4} />
        <path d="M553 262 L620 240 L620 284 Z" fill="#FFF3B0" opacity={0.18 + 0.08 * Math.sin(t * 12)} />
        <path d="M444 100 L462 80" stroke="#222" strokeWidth={4} /><rect x={456} y={70} width={22} height={14} rx={4} fill="#333" />
        {/* plate */}
        <rect x={70} y={312} width={118} height={34} rx={4} fill="#F7D417" stroke="#222" strokeWidth={3} />
        <text x={129} y={336} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={18} fill="#111">KA 01 C 2026</text>
        <path d="M400 330 Q470 300 520 330" stroke="#111" strokeWidth={16} fill="none" />
      </g>
      <Wheel cx={128} cy={378} r={56} />
      <Wheel cx={470} cy={380} r={50} />
    </svg>
  );
};

/* ---------------------------------------------------------------- scene */
const Skyline: React.FC = () => (
  <svg viewBox="0 0 2400 300" width={2400} height={300}>
    <g fill="#E8C9A6" opacity={0.75}>
      <rect x={0} y={150} width={120} height={150} /><rect x={140} y={110} width={90} height={190} /><rect x={250} y={170} width={140} height={130} />
      {/* domed civic building */}
      <rect x={430} y={170} width={420} height={130} /><rect x={560} y={120} width={160} height={50} /><path d="M580 120 A60 70 0 0 1 700 120 Z" /><rect x={636} y={30} width={8} height={30} />
      {Array.from({ length: 10 }, (_, i) => <rect key={i} x={450 + i * 40} y={190} width={14} height={90} fill="#D9B48C" />)}
      <rect x={900} y={90} width={110} height={210} /><rect x={1030} y={140} width={160} height={160} /><rect x={1210} y={60} width={90} height={240} />
      <rect x={1320} y={160} width={200} height={140} /><rect x={1540} y={110} width={120} height={190} /><rect x={1690} y={150} width={180} height={150} />
      <rect x={1900} y={80} width={100} height={220} /><rect x={2020} y={170} width={170} height={130} /><rect x={2210} y={120} width={190} height={180} />
    </g>
  </svg>
);

const Pop: React.FC<{ at: number; t: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, t, children, style }) => {
  const s = spring({ frame: Math.round((t - at) * FPS_B), fps: FPS_B, config: { damping: 13, stiffness: 160 } });
  return <div style={{ opacity: Math.min(1, s * 1.4), transform: `translateY(${(1 - s) * 40}px) scale(${0.85 + 0.15 * s})`, ...style }}>{children}</div>;
};

export const BlrAuto: React.FC = () => {
  const f = useCurrentFrame(); const t = f / FPS_B;
  const cam = camPos(t) * SHOP_W;
  const v = (camPos(t + 1 / FPS_B) - camPos(t)) * SHOP_W;   // px per frame
  // integrate wheel spin from camera travel
  const travelled = cam + 600;
  const spin = (travelled / (2 * Math.PI * 56)) * 360;
  const bob = Math.sin(t * 22) * (1.5 + Math.min(4, Math.abs(v) * 0.15));
  const shopX = (i: number) => 540 + i * SHOP_W - cam;     // shop centre on screen
  const active = Math.round(Math.min(5, Math.max(0, camPos(t))));
  const autoX = interpolate(t, [0, T_IN], [-520, 120], { ...clamp, easing: Easing.out(Easing.cubic) });
  const cta = t > ARRIVE + 0.25;
  const ctaK = spring({ frame: Math.round((t - ARRIVE - 0.3) * FPS_B), fps: FPS_B, config: { damping: 15, stiffness: 120 } });
  const pulse = 1 + 0.035 * Math.max(0, Math.sin((t - ARRIVE - 1.6) * 5)) * (t > ARRIVE + 1.6 ? 1 : 0);
  return (
    <AbsoluteFill style={{ background: "#FCEBD3", overflow: "hidden" }}>
      {/* sky */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #FFD9A8 0%, #FDEBD3 40%, #FCEBD3 100%)" }} />
      <div style={{ position: "absolute", left: 850, top: 300, width: 130, height: 130, borderRadius: "50%", background: "#FFC56B", opacity: 0.8, boxShadow: "0 0 120px #FFB34788" }} />
      <div style={{ position: "absolute", top: 1040, left: -((cam * 0.18) % 1200) }}><Skyline /></div>
      {/* back trees */}
      {Array.from({ length: 16 }, (_, i) => {
        const x = -300 + i * 560 - cam * 0.55;
        return <div key={"bt" + i} style={{ position: "absolute", left: ((x % 8960) + 8960) % 8960 - 600, top: 820, opacity: 0.55, filter: "saturate(0.7)" }}><Tree s={1} /></div>;
      })}
      {/* shops */}
      {SHOPS.map((s, i) => {
        const x = shopX(i);
        if (x < -700 || x > 1800) return null;
        return <div key={s.name} style={{ position: "absolute", left: x - 450, top: 360 }}><ShopFront s={s} lit={i === active ? 1 : 0.3} /></div>;
      })}
      {/* front trees between shops */}
      {SHOPS.map((_, i) => {
        const x = shopX(i) + SHOP_W / 2;
        if (x < -300 || x > 1400) return null;
        return <div key={"ft" + i} style={{ position: "absolute", left: x - 140, top: 880 }}><Tree s={1.25} /></div>;
      })}
      {/* footpath with Bengaluru black & yellow kerb */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1360, height: 70, background: "#C9C0B3" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1360, height: 70, backgroundImage: "linear-gradient(90deg, #00000014 2px, transparent 2px)", backgroundSize: "90px 100%", backgroundPositionX: -cam }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1430, height: 26, backgroundImage: "repeating-linear-gradient(90deg, #111 0 60px, #F7C531 60px 120px)", backgroundPositionX: -cam }} />
      {/* road */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1456, height: 464, background: "#3D3F44" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1456, height: 464, backgroundImage: "radial-gradient(#ffffff0a 1.5px, transparent 1.5px)", backgroundSize: "14px 14px", backgroundPositionX: -cam }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1800, height: 14, backgroundImage: "repeating-linear-gradient(90deg, #F2F2F2 0 120px, transparent 120px 220px)", backgroundPositionX: -cam }} />
      {/* the auto */}
      <div style={{ position: "absolute", left: autoX, top: 1336 }}><Auto spin={spin} bob={bob} t={t} /></div>
      {/* exhaust puffs */}
      {[0, 1, 2].map((i) => { const p = ((t * 1.6 + i / 3) % 1); return <div key={"ex" + i} style={{ position: "absolute", left: autoX + 40 - p * 160, top: 1690 - p * 60, width: 30 + p * 50, height: 30 + p * 50, borderRadius: "50%", background: "#9aa0a6", opacity: 0.35 * (1 - p) }} />; })}
      {/* honk bubble */}
      {[[0.75, 1.5], [ARRIVE - 0.15, ARRIVE + 0.6]].map(([a, b], i) => t > a && t < b ? (
        <div key={"h" + i} style={{ position: "absolute", left: autoX + 470, top: 1270, transform: `scale(${spring({ frame: Math.round((t - a) * FPS_B), fps: FPS_B, config: { damping: 9, stiffness: 240 } })}) rotate(-8deg)`, background: "#fff", border: "5px solid #111", borderRadius: 26, padding: "8px 22px", fontFamily: SANS, fontWeight: 800, fontSize: 40, color: "#111" }}>POM POM!</div>
      ) : null)}
      {/* heading */}
      <div style={{ position: "absolute", top: 120, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", opacity: cta ? 1 - ctaK : 1 }}>
        <Pop at={0.15} t={t}><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 104, color: "#1B1B1B", letterSpacing: -2 }}>WHAT WE DO</div></Pop>
        <Pop at={0.4} t={t}><div style={{ marginTop: 6, fontFamily: SANS, fontWeight: 600, fontSize: 34, color: "#8A5A2B", letterSpacing: 6 }}>NAMMA BENGALURU · QUANTUM WEAVE AI</div></Pop>
      </div>
      {/* CTA card */}
      {cta && (
        <div style={{ position: "absolute", left: 90, right: 90, top: 70, opacity: Math.min(1, ctaK * 1.3), transform: `translateY(${(1 - ctaK) * -60}px)` }}>
          <div style={{ background: "#ffffffF2", borderRadius: 40, padding: "38px 40px 44px", boxShadow: "0 24px 60px #4a2a0a33", display: "flex", flexDirection: "column", alignItems: "center", border: "4px solid #1B1B1B" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}><Img src={staticFile("qw-logo.png")} style={{ height: 84, width: "auto" }} /><div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 58, color: "#1B1B1B", letterSpacing: -1 }}>Quantum Weave <span style={{ color: "#18AFA6" }}>AI</span></div></div>
            <div style={{ marginTop: 10, fontFamily: SANS, fontWeight: 600, fontSize: 30, color: "#6B6B6B" }}>Meta Ads · Leads · AI Automation</div>
            <div style={{ marginTop: 26, display: "flex", gap: 22, transform: `scale(${pulse})` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, background: "#1B1B1B", color: "#fff", fontFamily: SANS, fontWeight: 800, fontSize: 44, padding: "20px 46px", borderRadius: 60 }}>
                <svg width="38" height="38" viewBox="0 0 24 24"><path d="M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 20c0-3.3 3.6-6 8-6M19 14v6M16 17h6" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>Follow</div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, background: "#18AFA6", color: "#fff", fontFamily: SANS, fontWeight: 800, fontSize: 44, padding: "20px 46px", borderRadius: 60 }}>
                <svg width="38" height="38" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4V5Z" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" /></svg>DM us</div>
            </div>
            <div style={{ marginTop: 20, fontFamily: SANS, fontWeight: 800, fontSize: 40, color: "#1B1B1B" }}>to know more 👇</div>
          </div>
        </div>
      )}
      <Audio src={staticFile("blr_auto_music.mp3")} />
    </AbsoluteFill>
  );
};
