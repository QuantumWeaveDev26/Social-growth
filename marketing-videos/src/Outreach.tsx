import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";

/**
 * Quantum Weave AI: AI outreach & lead generation explainer (white background, ~25 s).
 * Scattered tools → one dashboard → leads matched to offers and prioritised → AI agents call, WhatsApp, email and
 * follow up on autopilot → meetings booked → CTA. Designed on a 1080x1920 stage; 4:5 scales the stage to fit.
 */
const BLUE = "#2A63C6", TEAL = "#18AFA6", RED = "#E0262B", INK = "#121614", GREY = "#8A918E", PAPER = "#F5F7F8", GREEN = "#1FA855";
const FONT = "'Plus Jakarta Sans', sans-serif";
const u = 10.8;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const FPS_O = 30;
export const DURATION_O = 25 * FPS_O;

const Clock = React.createContext(0);
const useT = () => React.useContext(Clock) / FPS_O;
const useSpring = (at: number, cfg = { damping: 15, stiffness: 160 }) => spring({ frame: React.useContext(Clock) - Math.round(at * FPS_O), fps: FPS_O, config: cfg });
const Pop: React.FC<{ at: number; children: React.ReactNode; from?: number; style?: React.CSSProperties }> = ({ at, children, from = 40, style }) => {
  const s = useSpring(at);
  return <div style={{ opacity: s, transform: `translateY(${(1 - s) * from}px) scale(${0.94 + 0.06 * s})`, ...style }}>{children}</div>;
};
const H1: React.FC<{ children: React.ReactNode; color?: string; size?: number }> = ({ children, color = INK, size = 9 }) =>
  <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size * u, lineHeight: 1.04, letterSpacing: -0.035 * size * u, color, textAlign: "center" }}>{children}</div>;
const Grad: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  <span style={{ background: `linear-gradient(90deg, ${BLUE}, ${TEAL})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{children}</span>;

const Paper: React.FC = () => {
  const t = useT();
  return (
    <AbsoluteFill style={{ background: "#fff" }}>
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(#00000014 1.4px, transparent 1.4px)", backgroundSize: "54px 54px", backgroundPosition: `0 ${(t * 18) % 54}px` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${50 + 30 * Math.sin(t * 0.4)}% ${18 + 8 * Math.cos(t * 0.5)}%, ${TEAL}14 0%, transparent 45%), radial-gradient(circle at 15% 85%, ${BLUE}10 0%, transparent 40%)` }} />
    </AbsoluteFill>
  );
};

const Logo: React.FC<{ size?: number }> = ({ size = 6 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 0.35 * size * u }}>
    <Img src={staticFile("qw-logo.png")} style={{ height: 1.5 * size * u, width: "auto" }} />
    <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: size * u, letterSpacing: -0.03 * size * u, lineHeight: 1 }}><Grad>Quantum Weave AI</Grad></div>
  </div>
);

/* ---------------------------------------------------------------- icons (drawn, no brand logos) */
const Ico: React.FC<{ k: string; size: number; color?: string }> = ({ k, size, color = "#fff" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    {k === "crm" && <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 9v11" /></>}
    {k === "mail" && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>}
    {k === "call" && <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />}
    {k === "chat" && <><path d="M4 20l1.4-4A8 8 0 1 1 8.5 19z" /><path d="M9 10h.01M12 10h.01M15 10h.01" /></>}
    {k === "bolt" && <path d="M13 2L4 14h7l-1 8 9-12h-7z" />}
    {k === "check" && <path d="M5 12.5l4.5 4.5L19 7" />}
    {k === "cal" && <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>}
    {k === "spark" && <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />}
  </svg>
);
const CHANNELS = [
  { k: "crm", label: "CRM", color: BLUE, at: 3.94 },
  { k: "mail", label: "Inboxes", color: "#7B5CE0", at: 4.7 },
  { k: "call", label: "Calls", color: "#F08A24", at: 5.39 },
  { k: "chat", label: "WhatsApp", color: GREEN, at: 6.05 },
];

/* ---------------------------------------------------------------- 1. hook: chaos */
const Hook: React.FC = () => {
  const t = useT();
  const items = [
    { txt: "Lead_list_FINAL(3).xlsx", x: 8, y: 52, r: -8 }, { txt: "37 unread emails", x: 52, y: 58, r: 6 }, { txt: "Missed call · 4", x: 14, y: 68, r: 4 },
    { txt: "Follow up?? 🤔", x: 56, y: 72, r: -5 }, { txt: "Who called them last?", x: 20, y: 82, r: 7 }, { txt: "WhatsApp: 12 chats", x: 48, y: 88, r: -3 },
  ];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 22 * u }}>
        <Pop at={0.3}><H1 size={8}>Still chasing</H1></Pop>
        <Pop at={0.9}><H1 size={13} color={RED}>leads by hand?</H1></Pop>
      </AbsoluteFill>
      {items.map((it, i) => {
        const s = useSpring(0.35 + i * 0.12, { damping: 10, stiffness: 180 });
        const jit = Math.sin(t * 22 + i) * 0.5 * u;
        return <div key={it.txt} style={{ position: "absolute", left: `${it.x}%`, top: `${it.y - 12}%`, transform: `rotate(${it.r + jit / 4}deg) translate(${jit}px, 0) scale(${s})`, fontFamily: FONT, fontWeight: 700, fontSize: 3.2 * u, color: INK, background: i % 2 ? "#FFF4C2" : "#fff", border: "1px solid #e4e7e5", borderRadius: 1.6 * u, padding: `${1.4 * u}px ${2.4 * u}px`, boxShadow: `0 ${u}px ${3 * u}px #0002` }}>{it.txt}</div>;
      })}
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 2. connect */
const Connect: React.FC = () => {
  const t = useT();
  const hub = useSpring(7.0, { damping: 13, stiffness: 150 });
  const pos = [[18, 40], [82, 40], [18, 66], [82, 66]];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 10 * u, gap: 3 * u }}>
        <Pop at={2.26}><Logo size={6.4} /></Pop>
        <Pop at={3.35} from={20}><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 4.6 * u, color: GREY }}>connects everything</div></Pop>
      </AbsoluteFill>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {CHANNELS.map((c, i) => {
          const p = interpolate(t, [c.at + 0.2, 7.1], [0, 1], { ...clamp, easing: ease });
          const [x, y] = pos[i]; const x1 = x * 10.8, y1 = y * 19.2, x2 = 540, y2 = 53 * 19.2;
          const dash = (t * 140) % 40;
          return <line key={c.k} x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={c.color} strokeWidth={0.7 * u} strokeDasharray="14 12" strokeDashoffset={-dash} strokeLinecap="round" />;
        })}
      </svg>
      {CHANNELS.map((c, i) => {
        const s = useSpring(c.at, { damping: 12, stiffness: 190 });
        const [x, y] = pos[i];
        return (
          <div key={c.k} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, transform: `translate(-50%, -50%) scale(${s})`, display: "flex", flexDirection: "column", alignItems: "center", gap: 1.2 * u }}>
            <div style={{ width: 17 * u, height: 17 * u, borderRadius: 4.5 * u, background: c.color, display: "grid", placeItems: "center", boxShadow: `0 ${1.4 * u}px ${4 * u}px ${c.color}55` }}><Ico k={c.k} size={8.5 * u} /></div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 3.6 * u, color: INK }}>{c.label}</div>
          </div>
        );
      })}
      <div style={{ position: "absolute", left: "50%", top: "53%", transform: `translate(-50%, -50%) scale(${hub})`, opacity: hub }}>
        <div style={{ width: 34 * u, borderRadius: 3.4 * u, background: "#fff", boxShadow: `0 ${2 * u}px ${6 * u}px #10203033, 0 0 0 ${0.5 * u}px ${TEAL}55`, overflow: "hidden" }}>
          <div style={{ height: 4 * u, background: `linear-gradient(90deg, ${BLUE}, ${TEAL})`, display: "flex", alignItems: "center", gap: 0.8 * u, paddingLeft: 1.6 * u }}>{[0, 1, 2].map((i) => <span key={i} style={{ width: 1.2 * u, height: 1.2 * u, borderRadius: "50%", background: "#ffffffaa" }} />)}</div>
          <div style={{ padding: 2 * u, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.2 * u }}>
            {[0.8, 0.5, 0.65, 0.9].map((h, i) => <div key={i} style={{ height: 6 * u, borderRadius: 1.2 * u, background: PAPER, display: "flex", alignItems: "flex-end", padding: 0.8 * u }}><div style={{ width: "100%", height: `${h * 100}%`, borderRadius: 0.6 * u, background: i % 2 ? `${TEAL}88` : `${BLUE}66` }} /></div>)}
          </div>
        </div>
      </div>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 14 * u }}>
        <Pop at={6.85}><H1 size={8.5}>One <Grad>dashboard.</Grad></H1></Pop>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 3. match + prioritise */
const LEADS = [
  { name: "Apex Logistics", who: "Ops head · Pune", offer: "Lead generation", pri: 1 },
  { name: "Nova Clinics", who: "Founder · Bengaluru", offer: "Meta ads", pri: 0 },
  { name: "Urban Interiors", who: "Marketing · Mumbai", offer: "AI automation", pri: 2 },
  { name: "Bright Academy", who: "Director · Chennai", offer: "Meta ads", pri: 3 },
];
const PRI = [{ label: "HOT", c: RED }, { label: "HOT", c: RED }, { label: "WARM", c: "#F08A24" }, { label: "COLD", c: "#7E8A90" }];
const Match: React.FC = () => {
  const t = useT();
  const sort = interpolate(t, [10.7, 11.5], [0, 1], { ...clamp, easing: ease });
  const rowH = 15 * u;
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 12 * u }}>
      <Pop at={8.1}><H1 size={6.8}>Every lead, matched to</H1></Pop>
      <Pop at={9.5}><H1 size={8.5}><Grad>the right offer.</Grad></H1></Pop>
      <div style={{ position: "relative", width: 88 * u, height: 4 * rowH + 6 * u, marginTop: 6 * u, background: "#fff", borderRadius: 3 * u, boxShadow: `0 ${1.6 * u}px ${5 * u}px #10203022`, padding: 2.4 * u }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 2.4 * u, color: GREY, letterSpacing: 0.3 * u }}>LEADS · {sort > 0.5 ? "SORTED BY PRIORITY" : "NEW"}</div>
        {LEADS.map((l, i) => {
          const s = useSpring(8.25 + i * 0.12);
          const offer = useSpring(9.6 + i * 0.15, { damping: 12, stiffness: 200 });
          const badge = useSpring(10.75 + l.pri * 0.08, { damping: 11, stiffness: 220 });
          const y = (i + (l.pri - i) * sort) * rowH + 4.5 * u;
          const top = l.pri === 0 && sort > 0.5;
          return (
            <div key={l.name} style={{ position: "absolute", left: 2.4 * u, right: 2.4 * u, top: y, height: rowH - 1.6 * u, display: "flex", alignItems: "center", gap: 2 * u, padding: `0 ${2 * u}px`, borderRadius: 2 * u, opacity: s,
              background: top ? `${RED}0d` : PAPER, border: `${0.25 * u}px solid ${top ? `${RED}55` : "#eef1f2"}` }}>
              <div style={{ width: 7 * u, height: 7 * u, borderRadius: "50%", background: [BLUE, TEAL, "#7B5CE0", "#F08A24"][i], color: "#fff", display: "grid", placeItems: "center", fontFamily: FONT, fontWeight: 800, fontSize: 3 * u }}>{l.name[0]}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 3.4 * u, color: INK }}>{l.name}</div>
                <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 2.3 * u, color: GREY }}>{l.who}</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 0.8 * u }}>
                <span style={{ transform: `scale(${offer})`, fontFamily: FONT, fontWeight: 700, fontSize: 2.3 * u, color: BLUE, background: `${BLUE}12`, borderRadius: 2 * u, padding: `${0.4 * u}px ${1.4 * u}px` }}>→ {l.offer}</span>
                <span style={{ transform: `scale(${badge})`, fontFamily: FONT, fontWeight: 800, fontSize: 2.1 * u, color: "#fff", background: PRI[l.pri].c, borderRadius: 2 * u, padding: `${0.3 * u}px ${1.3 * u}px` }}>{PRI[l.pri].label}</span>
              </div>
            </div>
          );
        })}
      </div>
      <Pop at={10.75} style={{ marginTop: 4 * u }}><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 4 * u, color: INK }}>Hottest opportunities <span style={{ color: RED }}>first.</span></div></Pop>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 4. AI agents */
const Agents: React.FC = () => {
  const t = useT();
  const auto = interpolate(t, [18.5, 18.8], [0, 1], clamp);
  const wave = (i: number) => 0.3 + 0.7 * Math.abs(Math.sin(t * 9 + i * 0.7));
  const steps = [
    { day: "Day 1", k: "call", label: "AI agent call", c: "#F08A24", at: 15.06 },
    { day: "Day 2", k: "chat", label: "WhatsApp message", c: GREEN, at: 15.61 },
    { day: "Day 4", k: "mail", label: "Email with proposal", c: "#7B5CE0", at: 16.45 },
    { day: "Day 7", k: "bolt", label: "Smart follow-up", c: BLUE, at: 17.54 },
  ];
  const line = interpolate(t, [15.0, 18.0], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 10 * u }}>
      <Pop at={12.7}><H1 size={7}>Then our <Grad>AI agents</Grad></H1></Pop>
      <Pop at={14.08}><H1 size={9}>take over.</H1></Pop>
      {/* live call card */}
      <Pop at={14.4} style={{ marginTop: 4 * u }}>
        <div style={{ width: 84 * u, display: "flex", alignItems: "center", gap: 2.4 * u, background: INK, color: "#fff", borderRadius: 3 * u, padding: `${2.4 * u}px ${3 * u}px`, boxShadow: `0 ${1.6 * u}px ${5 * u}px #0003` }}>
          <div style={{ width: 9 * u, height: 9 * u, borderRadius: "50%", background: "#F08A24", display: "grid", placeItems: "center" }}><Ico k="call" size={4.6 * u} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 3.2 * u }}>AI agent calling Apex Logistics</div>
            <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 2.3 * u, opacity: 0.7 }}>Qualifying · booking a meeting</div>
          </div>
          <div style={{ display: "flex", gap: 0.6 * u, alignItems: "center", height: 6 * u }}>{Array.from({ length: 7 }).map((_, i) => <div key={i} style={{ width: 0.8 * u, height: `${wave(i) * 100}%`, background: TEAL, borderRadius: u }} />)}</div>
        </div>
      </Pop>
      {/* sequence */}
      <div style={{ position: "relative", width: 84 * u, marginTop: 4 * u, display: "flex", flexDirection: "column", gap: 2.2 * u }}>
        <div style={{ position: "absolute", left: 5 * u, top: 4 * u, width: 0.5 * u, height: `calc(${line * 100}% - ${8 * u}px)`, background: `linear-gradient(${BLUE}, ${TEAL})`, borderRadius: u }} />
        {steps.map((s) => {
          const p = useSpring(s.at, { damping: 14, stiffness: 170 });
          const done = useSpring(s.at + 0.45, { damping: 11, stiffness: 220 });
          return (
            <div key={s.day} style={{ display: "flex", alignItems: "center", gap: 2.4 * u, opacity: p, transform: `translateX(${(1 - p) * -10 * u}px)` }}>
              <div style={{ width: 10 * u, height: 10 * u, borderRadius: 3 * u, background: s.c, display: "grid", placeItems: "center", flex: "none", boxShadow: `0 ${u}px ${3 * u}px ${s.c}55` }}><Ico k={s.k} size={5 * u} /></div>
              <div style={{ flex: 1, background: "#fff", borderRadius: 2.4 * u, padding: `${1.6 * u}px ${2.4 * u}px`, boxShadow: `0 ${0.8 * u}px ${2.6 * u}px #0001`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 2.2 * u, color: GREY }}>{s.day}</div><div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 3.4 * u, color: INK }}>{s.label}</div></div>
                <span style={{ transform: `scale(${done})`, fontFamily: FONT, fontWeight: 800, fontSize: 2.2 * u, color: "#fff", background: GREEN, borderRadius: 2 * u, padding: `${0.4 * u}px ${1.4 * u}px` }}>SENT ✓</span>
              </div>
            </div>
          );
        })}
      </div>
      {/* autopilot toggle */}
      <div style={{ marginTop: 4 * u, display: "flex", alignItems: "center", gap: 2 * u, opacity: interpolate(t, [18.2, 18.5], [0, 1], clamp) }}>
        <div style={{ width: 14 * u, height: 7 * u, borderRadius: 4 * u, background: auto > 0.5 ? TEAL : "#d5dadd", position: "relative" }}>
          <div style={{ position: "absolute", top: 0.8 * u, left: (0.8 + 7 * auto) * u, width: 5.4 * u, height: 5.4 * u, borderRadius: "50%", background: "#fff", boxShadow: "0 2px 6px #0003" }} />
        </div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 5.4 * u, color: INK }}>On <Grad>autopilot.</Grad></div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 5. close */
const Close: React.FC = () => {
  const t = useT();
  const cols = ["Contacted", "Replied", "Meeting booked"];
  const cards = [{ n: "Apex Logistics", c: 2, at: 19.6 }, { n: "Nova Clinics", c: 2, at: 19.95 }, { n: "Urban Interiors", c: 1, at: 20.3 }, { n: "Bright Academy", c: 0, at: 20.5 }];
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 16 * u }}>
      <Pop at={19.46}><H1 size={7.2}>Your team just</H1></Pop>
      <Pop at={20.15}><H1 size={11}><Grad>shows up to close.</Grad></H1></Pop>
      <div style={{ display: "flex", gap: 2 * u, marginTop: 7 * u }}>
        {cols.map((c, ci) => (
          <div key={c} style={{ width: 28 * u, minHeight: 50 * u, background: ci === 2 ? `${TEAL}14` : PAPER, borderRadius: 2.6 * u, padding: 1.8 * u, border: ci === 2 ? `${0.3 * u}px solid ${TEAL}66` : "1px solid #eef1f2" }}>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 2.4 * u, color: ci === 2 ? TEAL : GREY, marginBottom: 1.6 * u }}>{c.toUpperCase()}</div>
            {cards.filter((k) => k.c === ci).map((k) => {
              const s = useSpring(k.at, { damping: 14, stiffness: 170 });
              return (
                <div key={k.n} style={{ opacity: s, transform: `translateX(${(1 - s) * -14 * u}px)`, background: "#fff", borderRadius: 1.8 * u, padding: `${1.4 * u}px ${1.6 * u}px`, marginBottom: 1.4 * u, boxShadow: `0 ${0.6 * u}px ${2 * u}px #0001` }}>
                  <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 2.6 * u, color: INK }}>{k.n}</div>
                  {ci === 2 && <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 2 * u, color: TEAL, marginTop: 0.4 * u }}>📅 Meeting booked</div>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div style={{ display: "none" }}>{t}</div>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- 6. CTA */
const Cta: React.FC = () => {
  const t = useT();
  const pulse = 1 + 0.04 * Math.max(0, Math.sin((t - 23.4) * 6)) * (t > 23.4 ? 1 : 0);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 5 * u }}>
      <Pop at={21.5}><Logo size={7.2} /></Pop>
      <Pop at={22.0}><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 4 * u, color: GREY, textAlign: "center", lineHeight: 1.3 }}>AI outreach & lead generation<br />CRM · Inbox · Calls · WhatsApp</div></Pop>
      <Pop at={22.95} from={30}>
        <div style={{ transform: `scale(${pulse})`, fontFamily: FONT, fontWeight: 800, fontSize: 7.5 * u, color: "#fff", background: `linear-gradient(90deg, ${BLUE}, ${TEAL})`, padding: `${2.6 * u}px ${8 * u}px`, borderRadius: 5 * u, boxShadow: `0 ${1.6 * u}px ${5 * u}px ${BLUE}55` }}>Book a demo</div>
      </Pop>
      <div style={{ position: "absolute", bottom: 9 * u, display: "flex", gap: 2.4 * u }}>
        {CHANNELS.map((c, i) => {
          const s = useSpring(22.3 + i * 0.1);
          return <div key={c.k} style={{ width: 10 * u, height: 10 * u, borderRadius: 3 * u, background: c.color, display: "grid", placeItems: "center", transform: `scale(${s})` }}><Ico k={c.k} size={5 * u} /></div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

const Cut: React.FC<{ at: number }> = ({ at }) => {
  const t = useT(); const o = interpolate(t, [at - 0.06, at, at + 0.16], [0, 0.85, 0], clamp);
  return o > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: o }} /> : null;
};
const S = (a: number, b: number) => ({ from: Math.round(a * FPS_O), durationInFrames: Math.round((b - a) * FPS_O) });
const CUTS = [2.15, 7.95, 12.6, 19.3, 21.35];

const Stage: React.FC = () => (
  <AbsoluteFill style={{ background: "#fff" }}>
    <Paper />
    <Sequence {...S(0, 2.15)}><Hook /></Sequence>
    <Sequence {...S(2.15, 7.95)}><Connect /></Sequence>
    <Sequence {...S(7.95, 12.6)}><Match /></Sequence>
    <Sequence {...S(12.6, 19.3)}><Agents /></Sequence>
    <Sequence {...S(19.3, 21.35)}><Close /></Sequence>
    <Sequence {...S(21.35, 25)}><Cta /></Sequence>
    {CUTS.map((c) => <Cut key={c} at={c} />)}
  </AbsoluteFill>
);

export const Outreach: React.FC = () => {
  const frame = useCurrentFrame(); const { width, height } = useVideoConfig();
  const k = Math.min(width / 1080, height / 1920);
  return (
    <Clock.Provider value={frame}>
      <AbsoluteFill style={{ background: "#fff", alignItems: "center", justifyContent: "center" }}>
        {height / width < 1.5 && <Paper />}
        <div style={{ position: "relative", width: 1080, height: 1920, transform: `scale(${k})`, flex: "none", overflow: "hidden" }}><Stage /></div>
      </AbsoluteFill>
      <Audio src={staticFile("outreach_mix.mp3")} />
    </Clock.Provider>
  );
};
