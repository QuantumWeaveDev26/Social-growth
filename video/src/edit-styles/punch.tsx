// "Punch" — fast contrast edit: hard cuts alternating cream and black, words slam in one at a time with the
// keyword big in the brand colour (glowing on black), tilted photo cut-outs on a drawn swoosh, halftone photos
// on black, emoji stickers, ticked value cards, a shake on every cut.
import React from "react";
import { AbsoluteFill, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, Media, SAFE, clamp, ease, fit, type CaptionProps, type EditStyle, type EndProps, type SceneProps } from "./common";

const CREAM = "#F5EFE8";
const BLACK = "#0A0A0A";
const isDark = (i: number) => i % 2 === 1;

const Scene: React.FC<SceneProps> = ({ beat, parsed, index, len, cutAt, first, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dark = isDark(index);
  const ink = dark ? "#FFFFFF" : "#1A1A1A";
  // shake on the cut
  const shakeAmt = first ? 0 : interpolate(frame, [0, 6], [1, 0], clamp);
  const shake = `${(random(`sx${index}-${frame}`) - 0.5) * 34 * shakeAmt}px ${(random(`sy${index}-${frame}`) - 0.5) * 22 * shakeAmt}px`;
  const zoom = first ? 1 : interpolate(frame, [0, 6], [1.06, 1], { ...clamp, easing: ease });
  // words slam in one by one across the first half of the scene
  const n = Math.max(1, parsed.words.length);
  const step = Math.max(2, Math.min(6, Math.floor((cutAt * 0.45) / n)));
  const pop = spring({ frame: frame - 3, fps, config: { damping: 11, stiffness: 170, mass: 0.8 } });
  const tilt = index % 4 === 0 ? -4 : 5;
  const swoosh = interpolate(frame, [0, 18], [1, 0], { ...clamp, easing: ease });
  const textTop = parsed.list ? 300 : dark ? 640 : SAFE.top + 140;
  return (
    <AbsoluteFill style={{ backgroundColor: dark ? BLACK : CREAM, translate: shake, scale: String(zoom) }}>
      {dark ? (
        <AbsoluteFill style={{ opacity: parsed.list ? 0.3 : 0.8 }}>
          <Media beat={beat} len={len} filter="grayscale(1) contrast(1.3) brightness(0.7)" imgStyle={{ scale: String(interpolate(frame, [0, len], [1.05, 1.15])) }} />
          <AbsoluteFill style={{ backgroundImage: `radial-gradient(circle at center, rgba(0,0,0,0) 0 2.4px, ${BLACK} 3.6px)`, backgroundSize: "10px 10px" }} />
          <AbsoluteFill style={{ background: `linear-gradient(180deg, ${BLACK} 0%, rgba(10,10,10,0.2) 35%, rgba(10,10,10,0.2) 60%, ${BLACK} 100%)` }} />
        </AbsoluteFill>
      ) : (
        <>
          <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
            <path
              d="M -160 1640 C 260 1260, 120 760, 620 640 S 1260 360, 1180 -120"
              fill="none" stroke="#D9D2CA" strokeWidth={120} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={swoosh}
            />
          </svg>
          {!parsed.list && (
            <div
              style={{
                position: "absolute", top: 790, left: 220, width: 640, height: 660, borderRadius: 40, overflow: "hidden",
                boxShadow: "0 40px 70px rgba(0,0,0,0.32)", rotate: `${tilt}deg`, scale: String(interpolate(pop, [0, 1], [0.55, 1])), opacity: Math.min(1, pop * 1.5),
              }}
            >
              <Media beat={beat} len={len} imgStyle={{ scale: String(interpolate(frame, [0, len], [1.04, 1.12])) }} />
            </div>
          )}
        </>
      )}

      {parsed.list ? (
        <div
          style={{
            position: "absolute", top: 640, left: 150, right: 150, padding: "50px 54px", borderRadius: 34, backgroundColor: dark ? "#161616" : "white",
            boxShadow: "0 30px 60px rgba(0,0,0,0.25)", rotate: "-2deg", scale: String(interpolate(pop, [0, 1], [0.7, 1])), opacity: pop,
            display: "flex", flexDirection: "column", gap: 34,
          }}
        >
          {parsed.list.map((it, i) => {
            const a = spring({ frame: frame - 8 - i * 9, fps, config: { damping: 12, stiffness: 180 } });
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 26, opacity: a, translate: `${(1 - a) * 60}px 0px` }}>
                <div style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: accent, color: "white", fontFamily: FONT, fontWeight: 800, fontSize: 46, display: "flex", alignItems: "center", justifyContent: "center", scale: String(a) }}>
                  ✓
                </div>
                <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: fit(it, 560, 70, 36, 0.58), color: ink }}>{it}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ position: "absolute", top: textTop, left: SAFE.side, right: SAFE.side, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "baseline", columnGap: 22, rowGap: 0 }}>
          {parsed.words.map((w, i) => {
            const f = frame - (first ? 0 : 2) - i * step;
            const a = interpolate(f, [0, 4], [0, 1], clamp);
            const s = interpolate(f, [0, 4, 7], [1.45, 0.96, 1], clamp);
            const size = w.em ? fit(w.w, 920, 160, 80, 0.62) : 66;
            return (
              <span
                key={i}
                style={{
                  display: "inline-block", fontFamily: FONT, fontWeight: w.em ? 800 : 600, fontSize: size, lineHeight: 1.1, opacity: a, scale: String(s),
                  color: w.em ? accent : ink, letterSpacing: w.em ? -2 : 0,
                  textShadow: w.em && dark ? `0 0 26px ${accent}CC, 0 0 70px ${accent}88` : "none",
                  width: w.em ? "100%" : undefined, textAlign: "center",
                }}
              >
                {w.w}
              </span>
            );
          })}
        </div>
      )}
      {parsed.emoji && (
        <div
          style={{
            position: "absolute", top: dark ? 430 : 700, right: 150, fontSize: 200, lineHeight: 1, filter: "drop-shadow(0 18px 26px rgba(0,0,0,0.35))",
            scale: String(spring({ frame: frame - 8, fps, config: { damping: 8, stiffness: 160 } })),
            rotate: `${interpolate(spring({ frame: frame - 8, fps, config: { damping: 6 } }), [0, 1], [-35, 8])}deg`,
          }}
        >
          {parsed.emoji}
        </div>
      )}
    </AbsoluteFill>
  );
};

const Caption: React.FC<CaptionProps> = ({ page, accent, beatAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = page.startMs + (frame / fps) * 1000;
  const dark = isDark(beatAt(t));
  return (
    <div style={{ position: "absolute", bottom: SAFE.bottom - 20, left: SAFE.side, right: SAFE.right, textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: 56, lineHeight: 1.2, whiteSpace: "pre-wrap" }}>
      {page.tokens.map((tk) => {
        const active = tk.fromMs <= t && tk.toMs > t;
        const lead = tk.text.match(/^\s*/)?.[0] || "";
        return (
          <React.Fragment key={tk.fromMs}>
            {lead}
            <span
              style={{
                display: "inline-block", color: active ? accent : dark ? "white" : BLACK,
                textShadow: dark ? (active ? `0 0 20px ${accent}AA` : "0 3px 12px rgba(0,0,0,0.8)") : "none",
              }}
            >
              {tk.text.slice(lead.length)}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const End: React.FC<EndProps> = ({ accent, logo, businessName, line }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = spring({ frame, fps, config: { damping: 10, stiffness: 170 } });
  const b = spring({ frame: frame - 6, fps, config: { damping: 10, stiffness: 170 } });
  const c = spring({ frame: frame - 12, fps, config: { damping: 10, stiffness: 170 } });
  return (
    <AbsoluteFill style={{ backgroundColor: BLACK, justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 36, padding: 90 }}>
      {logo && <Img src={staticFile(logo)} style={{ width: 220, scale: String(a), opacity: a }} />}
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fit(businessName, 900, 100, 56, 0.62), color: "white", textAlign: "center", scale: String(interpolate(b, [0, 1], [1.4, 1])), opacity: Math.min(1, b * 2) }}>
        {businessName}
      </div>
      {line && (
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 58, color: accent, textAlign: "center", textShadow: `0 0 26px ${accent}CC, 0 0 60px ${accent}77`, scale: String(interpolate(c, [0, 1], [1.4, 1])), opacity: Math.min(1, c * 2) }}>
          {line}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const punch: EditStyle = { label: "Contrast punch", overlap: 0, Scene, Caption, End };
