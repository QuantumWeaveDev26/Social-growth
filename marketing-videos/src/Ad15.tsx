import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Abs, useU, useT, Pop, DarkBg, LightBg, RedBg, Wipe, Bubbles, Icon, Card, Leaf, RED, INK, WHITE, MINT, FONT, clamp, ease } from "./Ad";

/** 15-second cut: hook → problem → impact → solution → CTA. Times are seconds in the final mix (src/words15.ts). */
export const FPS15 = 30;
export const DURATION15 = 15 * FPS15;

const Callout: React.FC = () => {
  const u = useU(); const t = useT();
  const draw = interpolate(t, [0.05, 0.7], [0, 100], { ...clamp, easing: ease });
  const words = ["BANGALORE", "BUSINESS", "OWNERS"]; const at = [0.2, 0.77, 1.13];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "relative", padding: `${2.6 * u}px ${4 * u}px` }}>
        <div style={{ position: "absolute", inset: 0, border: `${0.55 * u}px solid ${RED}`, borderRadius: 8 * u, clipPath: `inset(0 ${100 - draw}% 0 0 round ${8 * u}px)`, boxShadow: `0 0 ${4 * u}px ${RED}66` }} />
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 4.4 * u, color: WHITE, letterSpacing: 0.2 * u, display: "flex", gap: 1.4 * u, whiteSpace: "nowrap" }}>
          {words.map((w, i) => <Pop key={w} at={at[i]} from={20}>{w}</Pop>)}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Enquiries: React.FC = () => {
  const u = useU();
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: "24%" }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, color: WHITE, textAlign: "center", lineHeight: 1.05 }}>
        <div style={{ fontSize: 7.5 * u }}><Pop at={1.91}>Your</Pop> <Pop at={2.13}>Meta</Pop> <Pop at={2.41}>ads</Pop> <Pop at={2.77}>bring</Pop></div>
        <div style={{ fontSize: 14 * u, color: RED, marginTop: u }}><Pop at={3.06} from={80}>enquiries.</Pop></div>
      </div>
      <Bubbles start={2.95} grey={99} />
    </AbsoluteFill>
  );
};

const Problems: React.FC = () => {
  const u = useU(); const t = useT();
  const rows: Array<{ at: number; text: string; icon: "call" | "clock"; strike: number }> = [
    { at: 4.06, text: "Missed calls.", icon: "call", strike: 5.77 },
    { at: 4.84, text: "Late replies.", icon: "clock", strike: 6.0 },
  ];
  const lost = interpolate(t, [6.2, 6.45], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ justifyContent: "center", paddingLeft: "12%" }}>
      {rows.map((r) => {
        const s = interpolate(t, [r.strike, r.strike + 0.3], [0, 1], { ...clamp, easing: ease });
        return (
          <div key={r.text} style={{ display: "flex", alignItems: "center", gap: 4 * u, margin: `${3 * u}px 0` }}>
            <Pop at={r.at} from={30}><div style={{ width: 13 * u, height: 13 * u, borderRadius: 4 * u, background: `${RED}26`, border: `${0.3 * u}px solid ${RED}`, display: "grid", placeItems: "center" }}><Icon kind={r.icon} size={7 * u} color={WHITE} /></div></Pop>
            <Pop at={r.at + 0.05}>
              <span style={{ position: "relative", fontFamily: FONT, fontWeight: 800, fontSize: 9 * u, color: s > 0.5 ? "#ffffff80" : WHITE }}>
                {r.text}
                <span style={{ position: "absolute", left: 0, top: "54%", height: 0.9 * u, width: `${s * 100}%`, background: RED, borderRadius: u }} />
              </span>
            </Pop>
          </div>
        );
      })}
      <div style={{ marginTop: 4 * u, fontFamily: FONT, fontWeight: 800, fontSize: 7 * u, color: RED, opacity: lost, transform: `translateY(${(1 - lost) * 3 * u}px)` }}>= enquiries lost.</div>
    </AbsoluteFill>
  );
};

const Stop: React.FC = () => {
  const u = useU(); const t = useT();
  const hit = interpolate(t, [6.77, 6.93, 7.25], [1.25, 0.97, 1], clamp);
  const shake = t > 6.77 && t < 7.05 ? Math.sin(t * 120) * u * 0.6 * (7.05 - t) / 0.28 : 0;
  const ring = interpolate(t, [7.45, 8.2], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `translate(${shake}px, ${-shake}px)` }}>
      <svg style={{ position: "absolute", width: 95 * u, height: 95 * u }} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" fill="none" stroke={WHITE} strokeWidth="0.9" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - ring * 0.92} transform="rotate(-80 50 50)" strokeLinecap="round" />
      </svg>
      <div style={{ fontFamily: FONT, fontWeight: 800, color: WHITE, textAlign: "center", lineHeight: 0.98, transform: `scale(${hit})` }}>
        <div style={{ fontSize: 14.5 * u }}><Pop at={6.74} from={0}>Stop losing</Pop></div>
        <div style={{ fontSize: 15.5 * u }}><Pop at={7.45} from={60}>enquiries.</Pop></div>
      </div>
    </AbsoluteFill>
  );
};

const Solution: React.FC = () => {
  const u = useU(); const t = useT(); const { width, height } = useVideoConfig();
  const compact = height / width < 1.5;
  const line = interpolate(t, [10.1, 12.4], [0, 1], { ...clamp });
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: compact ? "8%" : "22%" }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 12 * u, color: RED, textAlign: "center" }}><Pop at={8.49}>AI automation</Pop></div>
      <div style={{ position: "relative", marginTop: (compact ? 4 : 8) * u, display: "flex", flexDirection: "column", gap: 4 * u, transform: compact ? "scale(0.86)" : undefined, transformOrigin: "top center" }}>
        <div style={{ position: "absolute", left: 9.5 * u, top: 8 * u, width: 0.5 * u, height: `calc(${line * 100}% - ${16 * u}px)`, background: `linear-gradient(${RED}, ${RED}55)`, borderRadius: u }} />
        <Card at={9.84} icon="bolt" accent={RED} title="Replies instantly" sub="while they’re still interested" />
        <Card at={11.06} icon="chat" accent={RED} title="Every enquiry" sub="followed up, none forgotten" />
        <Card at={12.27} icon="check" accent={RED} title="Sales opportunity" sub="ready for your team to close" last />
      </div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const u = useU(); const t = useT();
  const pulse = 1 + 0.04 * Math.max(0, Math.sin((t - 14) * 6)) * (t > 14 ? 1 : 0);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 6 * u }}>
      <Pop at={13.42}>
        <div style={{ display: "flex", alignItems: "center", gap: 2.4 * u, fontFamily: FONT, fontWeight: 800, fontSize: 10 * u, color: INK, letterSpacing: -0.3 * u }}>
          <Leaf size={11 * u} />BrandMint<span style={{ color: MINT }}>AI</span>
        </div>
      </Pop>
      <Pop at={13.56} from={30}>
        <div style={{ transform: `scale(${pulse})`, fontFamily: FONT, fontWeight: 800, fontSize: 8.5 * u, color: WHITE, background: RED, padding: `${2.8 * u}px ${8 * u}px`, borderRadius: 5 * u, boxShadow: `0 ${1.5 * u}px ${5 * u}px ${RED}55` }}>Book a demo</div>
      </Pop>
      <Pop at={13.9}><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 3.4 * u, color: RED, border: `${0.3 * u}px solid ${RED}`, borderRadius: 4 * u, padding: `${1.2 * u}px ${3.6 * u}px`, letterSpacing: 0.3 * u }}>BANGALORE BUSINESS OWNERS</div></Pop>
    </AbsoluteFill>
  );
};

const S = (a: number, b: number) => ({ from: Math.round(a * FPS15), durationInFrames: Math.round((b - a) * FPS15) });

export const Ad15: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Abs.Provider value={frame}>
      <AbsoluteFill style={{ background: INK }}>
        <Sequence {...S(0, 6.7)}><DarkBg /></Sequence>
        <Sequence {...S(0, 1.85)}><Callout /></Sequence>
        <Sequence {...S(1.85, 3.97)}><Enquiries /></Sequence>
        <Sequence {...S(3.97, 6.7)}><Problems /></Sequence>
        <Sequence {...S(6.7, 8.35)}><RedBg /><Stop /></Sequence>
        <Sequence {...S(8.35, 13.38)}><LightBg /><Solution /></Sequence>
        <Sequence {...S(13.38, 15)}><LightBg tint={MINT} /><EndCard /></Sequence>
        <Wipe at={6.7} color={RED} />
        <Wipe at={8.35} color={INK} />
        <Wipe at={13.38} color={RED} />
        <Audio src={staticFile("mix15.mp3")} />
      </AbsoluteFill>
    </Abs.Provider>
  );
};
