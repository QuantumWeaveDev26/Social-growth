import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";

/* Brand: the image creative's red on white, plus a warm near-black for the "problem" scenes. */
const RED = "#D7141A";
const RED_DEEP = "#9E0C12";
const INK = "#140C0E";
const WHITE = "#FFFFFF";
const MINT = "#1F9D74";
const FONT = "'Plus Jakarta Sans', sans-serif";

const Abs = React.createContext(0);
/** Absolute frame of the whole ad (Sequences reset useCurrentFrame, this doesn't). */
const useAbsFrame = () => React.useContext(Abs);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);

/** Unit: 1% of the shorter side, so the same layout works for 9:16 and 4:5. */
const useU = () => { const { width, height } = useVideoConfig(); return Math.min(width, height) / 100; };
const useT = () => { const f = useAbsFrame(); const { fps } = useVideoConfig(); return f / fps; };

/** A word or phrase that rises in when its moment arrives (time in seconds, absolute). */
const Pop: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties; from?: number }> = ({ at, children, style, from = 40 }) => {
  const f = useAbsFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame: f - Math.round(at * fps), fps, config: { damping: 16, stiffness: 170, mass: 0.7 } });
  return <span style={{ display: "inline-block", opacity: s, transform: `translateY(${(1 - s) * from}px) scale(${0.92 + 0.08 * s})`, ...style }}>{children}</span>;
};

/* ---------------------------------------------------------------- backgrounds */
const DarkBg: React.FC = () => {
  const t = useT(); const { width, height } = useVideoConfig();
  const x1 = 30 + 20 * Math.sin(t * 0.6), y1 = 25 + 10 * Math.cos(t * 0.5);
  const x2 = 75 + 15 * Math.cos(t * 0.45), y2 = 80 + 8 * Math.sin(t * 0.7);
  return (
    <AbsoluteFill style={{ background: INK }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${x1}% ${y1}%, ${RED}55 0%, transparent 45%), radial-gradient(circle at ${x2}% ${y2}%, #5B0F2A88 0%, transparent 50%)` }} />
      {/* fine grid */}
      <AbsoluteFill style={{ backgroundImage: "linear-gradient(#ffffff0d 1px, transparent 1px), linear-gradient(90deg, #ffffff0d 1px, transparent 1px)", backgroundSize: `${width / 12}px ${width / 12}px`, backgroundPosition: `0 ${(t * 20) % (width / 12)}px` }} />
      {/* drifting light streaks, like the reference */}
      {Array.from({ length: 14 }).map((_, i) => {
        const x = (i * 73) % 100; const len = 6 + ((i * 37) % 14); const sp = 10 + (i % 5) * 6;
        const y = ((i * 41 + t * sp) % 130) - 15;
        return <div key={i} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: 2, height: (len / 100) * height, background: i % 3 === 0 ? `${RED}cc` : "#ffffff40", borderRadius: 2 }} />;
      })}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 40%, #000000aa 100%)" }} />
    </AbsoluteFill>
  );
};

const LightBg: React.FC<{ tint?: string }> = ({ tint = RED }) => {
  const t = useT(); const u = useU();
  return (
    <AbsoluteFill style={{ background: WHITE }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${50 + 25 * Math.sin(t * 0.5)}% ${20 + 10 * Math.cos(t * 0.4)}%, ${tint}14 0%, transparent 55%)` }} />
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ position: "absolute", left: "50%", top: "50%", width: (70 + i * 30) * u, height: (70 + i * 30) * u, marginLeft: -(35 + i * 15) * u, marginTop: -(35 + i * 15) * u, borderRadius: "50%", border: `${0.25 * u}px solid ${tint}${i === 0 ? "22" : "14"}`, transform: `rotate(${t * (10 + i * 6)}deg) scale(${1 + 0.02 * Math.sin(t + i)})` }} />
      ))}
    </AbsoluteFill>
  );
};

const RedBg: React.FC = () => {
  const t = useT(); const { width } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: RED }}>
      <AbsoluteFill style={{ backgroundImage: `repeating-linear-gradient(135deg, ${RED_DEEP}55 0 2px, transparent 2px ${width / 60}px)`, backgroundPosition: `${t * 40}px 0` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 45%, #ff5a5a66 0%, transparent 55%)` }} />
    </AbsoluteFill>
  );
};

/** Diagonal band that sweeps across to hide a cut (centre of the sweep at `at`). */
const Wipe: React.FC<{ at: number; color?: string }> = ({ at, color = RED }) => {
  const t = useT(); const p = interpolate(t, [at - 0.25, at + 0.25], [-1.6, 1.6], clamp);
  if (p <= -1.6 || p >= 1.6) return null;
  return <AbsoluteFill style={{ background: `linear-gradient(115deg, transparent 0%, transparent ${45 + p * 50}%, ${color} ${50 + p * 50}%, ${color} ${70 + p * 50}%, transparent ${75 + p * 50}%)` }} />;
};

/* ---------------------------------------------------------------- scenes */
const Callout: React.FC = () => {
  const u = useU(); const t = useT();
  const draw = interpolate(t, [0.1, 0.9], [0, 100], { ...clamp, easing: ease });
  const words = ["BANGALORE", "BUSINESS", "OWNERS"]; const at = [0.35, 0.99, 1.63];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "relative", padding: `${2.6 * u}px ${4 * u}px` }}>
        <div style={{ position: "absolute", inset: 0, border: `${0.55 * u}px solid ${RED}`, borderRadius: 8 * u, clipPath: `inset(0 ${100 - draw}% 0 0 round ${8 * u}px)`, boxShadow: `0 0 ${4 * u}px ${RED}66` }} />
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 4.4 * u, color: WHITE, letterSpacing: 0.2 * u, display: "flex", gap: 1.4 * u, whiteSpace: "nowrap" }}>
          {words.map((w, i) => <Pop key={w} at={at[i]} from={20}>{w}</Pop>)}
        </div>
      </div>
      <div style={{ position: "absolute", top: "60%", fontFamily: FONT, fontWeight: 500, fontSize: 3.4 * u, color: "#ffffffaa", opacity: interpolate(t, [1.4, 1.9], [0, 1], clamp) }}>this one’s for you</div>
    </AbsoluteFill>
  );
};

const BUBBLES = ["Hi, what’s the price?", "Is this available today?", "Do you deliver to HSR?", "Can I get a quote?", "What are your timings?"];
const Bubbles: React.FC<{ start: number; grey: number }> = ({ start, grey }) => {
  const u = useU(); const t = useT(); const { fps } = useVideoConfig(); const f = useAbsFrame();
  const g = interpolate(t, [grey, grey + 0.8], [0, 1], clamp);
  return (
    <AbsoluteFill>
      {BUBBLES.map((b, i) => {
        const at = start + i * 0.32;
        const s = spring({ frame: f - Math.round(at * fps), fps, config: { damping: 14, stiffness: 140 } });
        const left = i % 2 ? 46 : 8; const top = 52 + i * 8.6;
        return (
          <div key={b} style={{ position: "absolute", left: `${left}%`, top: `${top}%`, transform: `translateY(${(1 - s) * 30 * u / 3}px) scale(${0.85 + 0.15 * s})`, opacity: s * (1 - 0.55 * g),
            background: g > 0.5 ? "#3a3236" : WHITE, color: g > 0.5 ? "#9d9396" : INK, borderRadius: `${3 * u}px ${3 * u}px ${3 * u}px ${i % 2 ? 3 * u : 0.6 * u}px`,
            padding: `${2 * u}px ${3 * u}px`, fontFamily: FONT, fontWeight: 600, fontSize: 3.3 * u, boxShadow: `0 ${u}px ${3 * u}px #0006`, display: "flex", alignItems: "center", gap: 1.6 * u, filter: `grayscale(${g})` }}>
            <span style={{ width: 2 * u, height: 2 * u, borderRadius: "50%", background: g > 0.5 ? "#6b6064" : MINT, flex: "none" }} />{b}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Enquiries: React.FC = () => {
  const u = useU();
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: "22%" }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, color: WHITE, textAlign: "center", lineHeight: 1.05 }}>
        <div style={{ fontSize: 7.5 * u }}><Pop at={2.35}>Your</Pop> <Pop at={2.59}>Meta</Pop> <Pop at={2.91}>ads</Pop></div>
        <div style={{ fontSize: 5 * u, fontWeight: 600, color: "#ffffffcc", marginTop: u }}><Pop at={3.23}>are bringing in</Pop></div>
        <div style={{ fontSize: 13 * u, color: RED, marginTop: u }}><Pop at={3.79} from={80}>enquiries.</Pop></div>
      </div>
      <Bubbles start={3.6} grey={99} />
    </AbsoluteFill>
  );
};

const HowMany: React.FC = () => {
  const u = useU(); const t = useT();
  const q = interpolate(t, [6.99, 7.3], [0.6, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Bubbles start={-10} grey={5.0} />
      <div style={{ fontFamily: FONT, fontWeight: 800, color: WHITE, textAlign: "center", lineHeight: 1.05, marginTop: "-30%" }}>
        <div style={{ fontSize: 6 * u, fontWeight: 600, color: "#ffffffcc" }}><Pop at={4.91}>But how many</Pop> <Pop at={5.71}>of them</Pop></div>
        <div style={{ fontSize: 8 * u, marginTop: u }}><Pop at={6.11}>actually</Pop> <Pop at={6.59}>become</Pop></div>
        <div style={{ fontSize: 17 * u, color: RED, transform: `scale(${q})`, opacity: q > 0.6 ? 1 : 0 }}>sales?</div>
      </div>
    </AbsoluteFill>
  );
};

const Icon: React.FC<{ kind: "call" | "clock" | "cold"; size: number; color: string }> = ({ kind, size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    {kind === "call" && <><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /><path d="M3 3l18 18" /></>}
    {kind === "clock" && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
    {kind === "cold" && <><path d="M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7" /><path d="M9 3l3 2 3-2M9 21l3-2 3 2" /></>}
  </svg>
);

const Problems: React.FC = () => {
  const u = useU(); const t = useT();
  const rows: Array<{ at: number; text: string; icon: "call" | "clock" | "cold"; strike: number }> = [
    { at: 8.03, text: "Missed call.", icon: "call", strike: 9.1 },
    { at: 9.23, text: "Late reply.", icon: "clock", strike: 10.45 },
    { at: 10.59, text: "Lead gone cold.", icon: "cold", strike: 11.9 },
  ];
  return (
    <AbsoluteFill style={{ justifyContent: "center", paddingLeft: "12%" }}>
      {rows.map((r) => {
        const s = interpolate(t, [r.strike, r.strike + 0.35], [0, 1], { ...clamp, easing: ease });
        return (
          <div key={r.text} style={{ display: "flex", alignItems: "center", gap: 4 * u, margin: `${3 * u}px 0` }}>
            <Pop at={r.at} from={30}><div style={{ width: 13 * u, height: 13 * u, borderRadius: 4 * u, background: `${RED}26`, border: `${0.3 * u}px solid ${RED}`, display: "grid", placeItems: "center" }}><Icon kind={r.icon} size={7 * u} color={WHITE} /></div></Pop>
            <Pop at={r.at + 0.05}>
              <span style={{ position: "relative", fontFamily: FONT, fontWeight: 800, fontSize: 8.4 * u, color: s > 0.5 ? "#ffffff80" : WHITE }}>
                {r.text}
                <span style={{ position: "absolute", left: 0, top: "54%", height: 0.9 * u, width: `${s * 100}%`, background: RED, borderRadius: u }} />
              </span>
            </Pop>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Stop: React.FC = () => {
  const u = useU(); const t = useT();
  const hit = interpolate(t, [12.59, 12.75, 13.1], [1.25, 0.97, 1], clamp);
  const shake = t > 12.59 && t < 12.9 ? Math.sin(t * 120) * u * 0.6 * (12.9 - t) / 0.31 : 0;
  const ring = interpolate(t, [13.3, 14.1], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `translate(${shake}px, ${-shake}px)` }}>
      <svg style={{ position: "absolute", width: 95 * u, height: 95 * u }} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" fill="none" stroke={WHITE} strokeWidth="0.9" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - ring * 0.92} transform="rotate(-80 50 50)" strokeLinecap="round" />
      </svg>
      <div style={{ fontFamily: FONT, fontWeight: 800, color: WHITE, textAlign: "center", lineHeight: 0.98, transform: `scale(${hit})` }}>
        <div style={{ fontSize: 14.5 * u }}><Pop at={12.55} from={0}>Stop losing</Pop></div>
        <div style={{ fontSize: 15.5 * u }}><Pop at={13.35} from={60}>enquiries.</Pop></div>
      </div>
    </AbsoluteFill>
  );
};

const CardIcon: React.FC<{ kind: string; size: number; color: string }> = ({ kind, size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    {kind === "chat" && <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10h8M8 13h5" /></>}
    {kind === "bolt" && <path d="M13 2L4 14h7l-1 8 9-12h-7z" fill={color} />}
    {kind === "loop" && <><path d="M4 12a8 8 0 0 1 14-5.3L20 9" /><path d="M20 4v5h-5" /><path d="M20 12a8 8 0 0 1-14 5.3L4 15" /><path d="M4 20v-5h5" /></>}
    {kind === "check" && <path d="M5 12.5l4.5 4.5L19 7" />}
  </svg>
);

const Card: React.FC<{ at: number; title: string; sub: string; icon: string; accent: string; last?: boolean }> = ({ at, title, sub, icon, accent, last }) => {
  const u = useU(); const f = useAbsFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame: f - Math.round(at * fps), fps, config: { damping: 15, stiffness: 150 } });
  return (
    <div style={{ opacity: s, transform: `translateX(${(1 - s) * -12 * u}px)`, display: "flex", alignItems: "center", gap: 3.5 * u, background: last ? RED : WHITE, color: last ? WHITE : INK,
      borderRadius: 4 * u, padding: `${3.4 * u}px ${4.2 * u}px`, boxShadow: `0 ${1.2 * u}px ${5 * u}px #14080a22`, border: last ? "none" : `${0.25 * u}px solid #eadfe0`, width: 78 * u }}>
      <div style={{ width: 11 * u, height: 11 * u, borderRadius: 3 * u, background: last ? "#ffffff30" : `${accent}18`, display: "grid", placeItems: "center", flex: "none" }}><CardIcon kind={icon} size={6 * u} color={last ? WHITE : accent} /></div>
      <div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 5.4 * u, lineHeight: 1.1 }}>{title}</div>
        <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 3.2 * u, opacity: 0.75, marginTop: 0.6 * u }}>{sub}</div>
      </div>
    </div>
  );
};

const Solution: React.FC = () => {
  const u = useU(); const t = useT(); const { width, height } = useVideoConfig();
  const compact = height / width < 1.5; // 4:5 feed version
  const line = interpolate(t, [16.3, 21.9], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: compact ? "5%" : "17%" }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, textAlign: "center", lineHeight: 1.05 }}>
        <div style={{ fontSize: 5.2 * u, color: INK, fontWeight: 600 }}><Pop at={14.43}>With</Pop></div>
        <div style={{ fontSize: 11 * u, color: RED }}><Pop at={14.67}>AI automation</Pop></div>
      </div>
      <div style={{ position: "relative", marginTop: (compact ? 3 : 7) * u, display: "flex", flexDirection: "column", gap: (compact ? 2.2 : 4) * u, transform: compact ? "scale(0.82)" : undefined, transformOrigin: "top center" }}>
        <div style={{ position: "absolute", left: 9.5 * u, top: 8 * u, width: 0.5 * u, height: `calc(${line * 100}% - ${16 * u}px)`, background: `linear-gradient(${RED}, ${RED}55)`, borderRadius: u }} />
        <Card at={15.95} icon="chat" accent={RED} title="Every enquiry" sub="from Facebook, Instagram and WhatsApp" />
        <Card at={17.51} icon="bolt" accent={RED} title="Instant reply" sub="answered while they’re still interested" />
        <Card at={18.75} icon="loop" accent={RED} title="Smart follow-up" sub="no lead left waiting" />
        <Card at={21.2} icon="check" accent={RED} title="Real sales opportunity" sub="handed to your team, ready to close" last />
      </div>
    </AbsoluteFill>
  );
};

const Leaf: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path d="M12 2.5c4.6 2.7 7 6.2 7 10.2A7 7 0 0 1 12 21.5a7 7 0 0 1-7-8.8C5 8.7 7.4 5.2 12 2.5Z" fill={MINT} />
    <path d="M12 7.5v13" stroke={WHITE} strokeWidth="1.6" strokeLinecap="round" />
    <path d="M12 12.5l3.2-2.4M12 16l-3.2-2.4" stroke={WHITE} strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const EndCard: React.FC = () => {
  const u = useU(); const t = useT();
  const pulse = 1 + 0.035 * Math.max(0, Math.sin((t - 25) * 5)) * (t > 25 ? 1 : 0);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 6 * u }}>
      <Pop at={23.07}>
        <div style={{ display: "flex", alignItems: "center", gap: 2.4 * u, fontFamily: FONT, fontWeight: 800, fontSize: 10 * u, color: INK, letterSpacing: -0.3 * u }}>
          <Leaf size={11 * u} />BrandMint<span style={{ color: MINT }}>AI</span>
        </div>
      </Pop>
      <Pop at={23.6}><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 4.6 * u, color: INK, opacity: 0.8, textAlign: "center" }}>Turn Meta enquiries into<br />sales opportunities.</div></Pop>
      <Pop at={24.67} from={30}>
        <div style={{ transform: `scale(${pulse})`, fontFamily: FONT, fontWeight: 800, fontSize: 8 * u, color: WHITE, background: RED, padding: `${2.8 * u}px ${8 * u}px`, borderRadius: 5 * u, boxShadow: `0 ${1.5 * u}px ${5 * u}px ${RED}55` }}>Book a demo</div>
      </Pop>
      <Pop at={25.5}><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 3.4 * u, color: RED, border: `${0.3 * u}px solid ${RED}`, borderRadius: 4 * u, padding: `${1.2 * u}px ${3.6 * u}px`, letterSpacing: 0.3 * u }}>BANGALORE BUSINESS OWNERS</div></Pop>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- timeline */
export const FPS = 30;
export const DURATION = 28 * FPS;
const S = (a: number, b: number) => ({ from: Math.round(a * FPS), durationInFrames: Math.round((b - a) * FPS) });

export const Ad: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Abs.Provider value={frame}>
      <AbsoluteFill style={{ background: INK }}>
        <Sequence {...S(0, 12.45)}><DarkBg /></Sequence>
        <Sequence {...S(0, 2.3)}><Callout /></Sequence>
        <Sequence {...S(2.3, 4.85)}><Enquiries /></Sequence>
        <Sequence {...S(4.85, 7.95)}><HowMany /></Sequence>
        <Sequence {...S(7.95, 12.45)}><Problems /></Sequence>
        <Sequence {...S(12.45, 14.25)}><RedBg /><Stop /></Sequence>
        <Sequence {...S(14.25, 22.9)}><LightBg /><Solution /></Sequence>
        <Sequence {...S(22.9, 28)}><LightBg tint={MINT} /><EndCard /></Sequence>
        <Wipe at={7.95} color={RED} />
        <Wipe at={14.25} color={INK} />
        <Wipe at={22.9} color={RED} />
        <Audio src={staticFile("mix.mp3")} />
      </AbsoluteFill>
    </Abs.Provider>
  );
};

export { Abs, useU, useT, Pop, DarkBg, LightBg, RedBg, Wipe, Bubbles, Icon, Card, Leaf, RED, INK, WHITE, MINT, FONT, clamp, ease };
