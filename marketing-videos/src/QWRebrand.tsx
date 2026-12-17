import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, Easing } from "remotion";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";

export const FPS_R = 30;
const CUT = 29.65;                       // original outro starts here
export const DURATION_R = Math.round(33.46 * FPS_R);
const SANS = "'Plus Jakarta Sans', sans-serif";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Black monochrome wordmark sitting where the original logo was. */
const Wordmark: React.FC<{ color: string; scale?: number }> = ({ color, scale = 1 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 14 * scale }}>
    <Img src={staticFile("qw-logo.png")} style={{ height: 64 * scale, width: "auto", filter: color === "#fff" ? "brightness(0) invert(1)" : "brightness(0)" }} />
    <div style={{ fontFamily: SANS, fontWeight: 800, color, lineHeight: 0.95, letterSpacing: 1.5 * scale }}>
      <div style={{ fontSize: 34 * scale }}>QUANTUM</div>
      <div style={{ fontSize: 34 * scale }}>WEAVE <span style={{ fontWeight: 500 }}>AI</span></div>
    </div>
  </div>
);

const Outro: React.FC = () => {
  const f = useCurrentFrame(); const t = f / FPS_R;
  const s = (at: number) => spring({ frame: f - Math.round(at * FPS_R), fps: FPS_R, config: { damping: 16, stiffness: 150 } });
  const rise = (at: number) => ({ opacity: s(at), transform: `translateY(${(1 - s(at)) * 30}px)` });
  const fadeIn = interpolate(t, [0, 0.25], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#0b0b0b", opacity: fadeIn, alignItems: "center", justifyContent: "center" }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ position: "absolute", left: "50%", top: "44%", width: 760 + i * 260, height: 760 + i * 260, marginLeft: -(380 + i * 130), marginTop: -(380 + i * 130), borderRadius: "50%",
          border: "2px solid #ffffff10", boxShadow: "inset 0 0 120px #ffffff08", transform: `rotate(${t * (20 + i * 10) * (i % 2 ? -1 : 1)}deg) scale(${1 + 0.03 * Math.sin(t * 2 + i)})` }} />
      ))}
      <div style={{ position: "absolute", top: "30%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ transform: `scale(${0.8 + 0.2 * s(0.15)})`, opacity: s(0.15) }}><Wordmark color="#fff" scale={2.1} /></div>
        <div style={{ ...rise(0.55), marginTop: 26, fontFamily: SANS, fontWeight: 500, fontSize: 34, color: "#bdbdbd", letterSpacing: 1 }}>AI Ads · Leads · Automation</div>
        <div style={{ ...rise(1.0), marginTop: 110, fontFamily: SANS, fontWeight: 800, fontSize: 64, color: "#fff", textAlign: "center", lineHeight: 1.1 }}>Want this for<br />your business?</div>
        <div style={{ ...rise(1.4), marginTop: 46, display: "flex", gap: 26 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, background: "#fff", color: "#0b0b0b", fontFamily: SANS, fontWeight: 800, fontSize: 40, padding: "22px 44px", borderRadius: 60 }}>
            <svg width="34" height="34" viewBox="0 0 24 24"><path d="M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 20c0-3.3 3.6-6 8-6M19 14v6M16 17h6" fill="none" stroke="#0b0b0b" strokeWidth="2.4" strokeLinecap="round" /></svg>Follow</div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, background: "transparent", border: "3px solid #fff", color: "#fff", fontFamily: SANS, fontWeight: 800, fontSize: 40, padding: "19px 44px", borderRadius: 60 }}>
            <svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4V5Z" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" /></svg>DM us</div>
        </div>
        <div style={{ ...rise(1.8), marginTop: 40, fontFamily: SANS, fontWeight: 500, fontSize: 36, color: "#d0d0d0" }}>to know more</div>
      </div>
    </AbsoluteFill>
  );
};

export const QWRebrand: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Sequence durationInFrames={Math.round(CUT * FPS_R)}>
      <AbsoluteFill>
        <OffthreadVideo src={staticFile("sw_clean.mp4")} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        {/* original logo box: y 52–118 of 1136 → ×1.69 at 1920 */}
        <div style={{ position: "absolute", top: 92, left: 0, right: 0, display: "flex", justifyContent: "center" }}><Wordmark color="#111" scale={1.05} /></div>
      </AbsoluteFill>
    </Sequence>
    <Sequence from={Math.round(CUT * FPS_R)}><Outro /></Sequence>
    <Audio src={staticFile("sw_clean.mp4")} />
  </AbsoluteFill>
);
