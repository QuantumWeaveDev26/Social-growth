// "Collage" — grey studio collage: brand-colour circle / bar shapes, tilted polaroid cut-outs with deep
// shadows, keyword stacked as outline type, viewfinder corner brackets, whip-pan slides between scenes,
// block-highlight captions, hand-drawn signature end card.
import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, Media, SAFE, SERIF, clamp, ease, emphasisLines, fit, readableOn, type CaptionProps, type EditStyle, type EndProps, type SceneProps } from "./common";

const INK = "#111111";
const BG = "radial-gradient(circle at 50% 38%, #F6F6F6 0%, #DCDCDC 55%, #B9B9B9 100%)";

const Brackets: React.FC<{ a: number }> = ({ a }) => {
  const s = 80;
  const box: React.CSSProperties = { position: "absolute", width: s, height: s, borderColor: INK, borderStyle: "solid", opacity: a };
  const inset = 70 + (1 - a) * 40;
  return (
    <>
      <div style={{ ...box, left: inset, top: 170 + (1 - a) * 40, borderWidth: "6px 0 0 6px" }} />
      <div style={{ ...box, right: inset, top: 170 + (1 - a) * 40, borderWidth: "6px 6px 0 0" }} />
      <div style={{ ...box, left: inset, bottom: 300 + (1 - a) * 40, borderWidth: "0 0 6px 6px" }} />
      <div style={{ ...box, right: inset, bottom: 300 + (1 - a) * 40, borderWidth: "0 6px 6px 0" }} />
    </>
  );
};

const Polaroid: React.FC<{ beat: SceneProps["beat"]; len: number; style: React.CSSProperties }> = ({ beat, len, style }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", backgroundColor: "white", padding: 16, boxShadow: "0 50px 70px rgba(0,0,0,0.38), 0 8px 18px rgba(0,0,0,0.2)", ...style }}>
      <div style={{ width: "100%", height: "100%", overflow: "hidden" }}>
        <Media beat={beat} len={len} filter="contrast(1.08) saturate(1.05)" imgStyle={{ scale: String(interpolate(frame, [0, len], [1.04, 1.14])) }} />
      </div>
    </div>
  );
};

const Scene: React.FC<SceneProps> = ({ beat, parsed, index, len, cutAt, first, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layout = index % 3;
  // whip pan in from the right, out to the left
  const inP = first ? 1 : interpolate(frame, [0, 8], [0, 1], { ...clamp, easing: ease });
  const outP = len > cutAt ? interpolate(frame, [cutAt, len], [0, 1], clamp) : 0;
  const x = (1 - inP) * 1100 - outP * 500;
  const blur = (1 - inP) * 26 + outP * 26;
  const shape = spring({ frame: frame - 2, fps, config: { damping: 14, stiffness: 120 } });
  const card = spring({ frame: frame - 5, fps, config: { damping: 13, stiffness: 130 } });
  const { pre, em, post } = emphasisLines(parsed.words);
  const keyword = (em || parsed.list?.[0] || "").toUpperCase();
  const bar = interpolate(frame, [0, 12], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ background: BG, translate: `${x}px 0px`, filter: blur > 0.5 ? `blur(${blur}px)` : undefined }}>
      {/* shapes */}
      {layout === 0 && <div style={{ position: "absolute", left: 540 - 390, top: 1080 - 390, width: 780, height: 780, borderRadius: "50%", backgroundColor: accent, scale: String(shape), boxShadow: "inset -30px -40px 80px rgba(0,0,0,0.18)" }} />}
      {layout === 1 && <div style={{ position: "absolute", left: 110, top: 0, width: 400, height: 1920, backgroundColor: accent, scale: `1 ${bar}`, transformOrigin: "top center" }} />}
      {layout === 2 && keyword && (
        <div style={{ position: "absolute", top: parsed.list ? 560 : 640, left: -200, right: -200, rotate: "-8deg", textAlign: "center" }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                fontFamily: FONT, fontWeight: 800, fontSize: fit(keyword, 1100, 230, 90, 0.7), lineHeight: 0.98, letterSpacing: -4, color: i === 1 ? accent : "transparent",
                WebkitTextStroke: i === 1 ? undefined : `4px ${INK}`, translate: `${interpolate(frame, [0, len], [i % 2 ? -60 : 60, i % 2 ? 60 : -60])}px 0px`,
              }}
            >
              {keyword}
            </div>
          ))}
        </div>
      )}

      {/* picture / list */}
      {parsed.list ? (
        <div style={{ position: "absolute", top: 1000, left: 170, right: 150, display: "flex", flexDirection: "column", gap: 30, rotate: "-3deg" }}>
          {parsed.list.map((it, i) => {
            const a = spring({ frame: frame - 6 - i * 8, fps, config: { damping: 13, stiffness: 150 } });
            return (
              <div key={i} style={{ alignSelf: i % 2 ? "flex-end" : "flex-start", fontFamily: FONT, fontWeight: 800, fontSize: fit(it, 700, 64, 36, 0.6), color: i % 2 ? readableOn(accent) : "white", backgroundColor: i % 2 ? accent : INK, padding: "16px 34px", translate: `${(1 - a) * (i % 2 ? 300 : -300)}px 0px`, opacity: a, boxShadow: "0 20px 34px rgba(0,0,0,0.25)" }}>
                {it}
              </div>
            );
          })}
        </div>
      ) : layout === 0 ? (
        <Polaroid beat={beat} len={len} style={{ left: 260, top: 760, width: 560, height: 720, rotate: `${interpolate(card, [0, 1], [-18, -5])}deg`, scale: String(interpolate(card, [0, 1], [0.6, 1])), opacity: Math.min(1, card * 1.6) }} />
      ) : layout === 1 ? (
        <Polaroid beat={beat} len={len} style={{ left: 250, top: 700, width: 680, height: 780, rotate: `${interpolate(card, [0, 1], [12, 3])}deg`, translate: `${(1 - card) * 400}px 0px` }} />
      ) : (
        <Polaroid beat={beat} len={len} style={{ left: 250, top: 840, width: 580, height: 700, rotate: `${interpolate(card, [0, 1], [-10, 4])}deg`, translate: `0px ${(1 - card) * 500}px` }} />
      )}

      <Brackets a={interpolate(frame, [3, 14], [0, 1], { ...clamp, easing: ease })} />

      {/* headline: small / BIG / small, left aligned and tilted */}
      <div style={{ position: "absolute", top: SAFE.top + 90, left: SAFE.side + 40, right: SAFE.side, rotate: "-3deg", color: INK, fontFamily: FONT }}>
        {[pre, em, post].map((txt, k) => {
          if (!txt) return null;
          const a = spring({ frame: frame - 4 - k * 5, fps, config: { damping: 12, stiffness: 160 } });
          return (
            <div
              key={k}
              style={{
                fontWeight: k === 1 ? 800 : 700, fontSize: k === 1 ? fit(txt, 860, 150, 70, 0.64) : 56, lineHeight: k === 1 ? 0.98 : 1.15, letterSpacing: k === 1 ? -4 : -1,
                opacity: Math.min(1, a * 1.5), translate: `${(1 - a) * -120}px 0px`, marginLeft: k === 2 ? 120 : 0,
              }}
            >
              {txt}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Caption: React.FC<CaptionProps> = ({ page, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = page.startMs + (frame / fps) * 1000;
  return (
    <div style={{ position: "absolute", bottom: SAFE.bottom, left: SAFE.side, right: SAFE.right, textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: 54, lineHeight: 1.3, whiteSpace: "pre-wrap", color: INK, rotate: "-2deg" }}>
      {page.tokens.map((tk) => {
        const active = tk.fromMs <= t && tk.toMs > t;
        const lead = tk.text.match(/^\s*/)?.[0] || "";
        return (
          <React.Fragment key={tk.fromMs}>
            {lead}
            <span style={active ? { backgroundColor: accent, color: readableOn(accent), padding: "0 10px" } : { backgroundColor: "rgba(255,255,255,0.85)", padding: "0 6px" }}>{tk.text.slice(lead.length)}</span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const End: React.FC<EndProps> = ({ accent, logo, businessName, line }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const circle = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const draw = interpolate(frame, [6, 34], [0, 1], { ...clamp, easing: ease });
  const fill = interpolate(frame, [26, 38], [0, 1], clamp);
  const c = spring({ frame: frame - 30, fps, config: { damping: 12, stiffness: 160 } });
  const size = fit(businessName, 940, 130, 60, 0.5);
  return (
    <AbsoluteFill style={{ background: BG, justifyContent: "center", alignItems: "center" }}>
      <div style={{ position: "absolute", left: 540 - 330, top: 960 - 330 - 120, width: 660, height: 660, borderRadius: "50%", backgroundColor: accent, scale: String(circle) }} />
      {logo && <Img src={staticFile(logo)} style={{ position: "absolute", top: 960 - 120 - 110, left: 540 - 110, width: 220, opacity: circle }} />}
      <svg width={1080} height={300} style={{ position: "absolute", top: 1180 }}>
        <text
          x={540} y={170} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontWeight={700} fontSize={size}
          fill={INK} fillOpacity={fill} stroke={INK} strokeWidth={2.5} style={{ strokeDasharray: 3000, strokeDashoffset: (1 - draw) * 3000 }}
        >
          {businessName}
        </text>
      </svg>
      {line && (
        <div style={{ position: "absolute", top: 1480, fontFamily: FONT, fontWeight: 800, fontSize: 44, color: "white", backgroundColor: INK, padding: "14px 36px", rotate: "-2deg", scale: String(c), opacity: c }}>
          {line}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const collage: EditStyle = { label: "Neon collage", overlap: 8, Scene, Caption, End, grain: 0.1 };
