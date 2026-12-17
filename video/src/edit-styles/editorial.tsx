// "Editorial" — documentary / newspaper look: warm paper, serif headlines with a highlighter sweep on the
// keyword, photos as tilted prints with a slow 3D camera drift or as circle portraits with a drawn ring,
// numbers that count up, checklists that tick, typewriter captions, navy end card with a drawn ring.
import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, Media, SAFE, SERIF, clamp, ease, fit, type CaptionProps, type EditStyle, type EndProps, type SceneProps } from "./common";

const PAPER = "#ECE7DD";
const INK = "#161616";
const MARKER = "#FFE45C";
const PRINT = "grayscale(0.55) sepia(0.3) contrast(1.08)";

const Ring: React.FC<{ size: number; progress: number; color: string; width?: number }> = ({ size, progress, color, width = 5 }) => (
  <svg width={size} height={size} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
    <circle cx={size / 2} cy={size / 2} r={size / 2} fill="none" stroke={color} strokeWidth={width} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - progress} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
  </svg>
);

const Scene: React.FC<SceneProps> = ({ beat, parsed, index, len, cutAt, first }) => {
  const frame = useCurrentFrame();
  const fadeIn = first ? 1 : interpolate(frame, [0, 8], [0, 1], clamp);
  const t0 = first ? 0 : 5;
  const p = interpolate(frame, [0, len], [0, 1]);
  const portrait = index % 2 === 1;
  const num = parsed.number && !parsed.list ? parsed.number : null;
  const count = num ? interpolate(frame, [t0 + 4, t0 + 28], [0, num.value], { ...clamp, easing: ease }) : 0;
  const headSize = fit(parsed.words.map((w) => w.w).join(" "), 900, 104, 58, 0.55);
  const exit = interpolate(frame, [cutAt - 4, cutAt + 4], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ backgroundColor: PAPER, opacity: fadeIn }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(255,255,255,0.5) 0%, rgba(0,0,0,0) 55%, rgba(60,40,10,0.22) 100%)" }} />

      {/* picture */}
      {parsed.list ? null : num ? (
        <AbsoluteFill style={{ opacity: 0.2 }}>
          <Media beat={beat} len={len} filter="grayscale(1) contrast(1.2)" />
        </AbsoluteFill>
      ) : portrait ? (
        <div style={{ position: "absolute", left: 540 - 320, top: 760, width: 640, height: 640, opacity: interpolate(frame, [t0, t0 + 10], [0, 1], clamp) }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden", boxShadow: "0 30px 60px rgba(40,30,10,0.3)" }}>
            <Media beat={beat} len={len} filter={PRINT} imgStyle={{ scale: String(interpolate(p, [0, 1], [1.2, 1.05])) }} />
          </div>
          <div style={{ position: "absolute", inset: -26 }}>
            <Ring size={692} progress={interpolate(frame, [t0 + 2, t0 + 26], [0, 1], { ...clamp, easing: ease })} color={INK} width={4} />
          </div>
        </div>
      ) : (
        <div style={{ position: "absolute", inset: 0, perspective: 1400 }}>
          <div
            style={{
              position: "absolute", left: 110, right: 110, top: 680, height: 760, backgroundColor: "white", padding: 18, boxShadow: "0 40px 80px rgba(40,30,10,0.35)",
              transform: `rotateX(${interpolate(p, [0, 1], [16, 5])}deg) rotateY(${interpolate(p, [0, 1], [-12, 6])}deg) rotateZ(${interpolate(p, [0, 1], [-2, 1])}deg) scale(${interpolate(p, [0, 1], [1.1, 1.0])})`,
            }}
          >
            <div style={{ width: "100%", height: "100%", overflow: "hidden" }}>
              <Media beat={beat} len={len} filter={PRINT} />
            </div>
          </div>
        </div>
      )}

      {/* headline */}
      {!parsed.list && (
        <div style={{ position: "absolute", top: SAFE.top + 70, left: SAFE.side, right: SAFE.side, textAlign: "center", fontFamily: SERIF, fontWeight: 900, fontSize: headSize, lineHeight: 1.12, color: INK, opacity: 1 - exit }}>
          {parsed.words.map((w, i) => {
            const a = interpolate(frame - t0 - i * 3, [0, 10], [0, 1], { ...clamp, easing: ease });
            const hl = interpolate(frame - t0 - 10 - i * 3, [0, 12], [0, 100], { ...clamp, easing: ease });
            return (
              <React.Fragment key={i}>
                <span
                  style={{
                    display: "inline-block", opacity: a, translate: `0px ${(1 - a) * 18}px`, fontStyle: w.em ? "italic" : "normal", padding: w.em ? "0 10px" : 0,
                    backgroundImage: w.em ? `linear-gradient(${MARKER}, ${MARKER})` : undefined, backgroundRepeat: "no-repeat", backgroundPosition: "0 88%", backgroundSize: `${hl}% 46%`,
                  }}
                >
                  {w.w}
                </span>{" "}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {num && (
        <div style={{ position: "absolute", top: 820, left: 0, right: 0, textAlign: "center", fontFamily: SERIF, fontWeight: 900, fontSize: fit(`${num.prefix}${num.value}${num.suffix}`, 900, 340, 120, 0.62), color: INK, letterSpacing: -6 }}>
          {num.prefix}
          {count.toLocaleString("en-US", { minimumFractionDigits: num.decimals, maximumFractionDigits: num.decimals })}
          <span style={{ fontStyle: "italic" }}>{num.suffix}</span>
        </div>
      )}

      {parsed.list && (
        <div style={{ position: "absolute", top: 600, left: 150, right: 120, display: "flex", flexDirection: "column", gap: 60 }}>
          {parsed.list.map((it, i) => {
            const a = interpolate(frame - t0 - i * 12, [0, 10], [0, 1], { ...clamp, easing: ease });
            const tick = interpolate(frame - t0 - 8 - i * 12, [0, 8], [0, 1], clamp);
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 34, opacity: a, translate: `0px ${(1 - a) * 20}px` }}>
                <svg width={66} height={66} style={{ flexShrink: 0, scale: "1.25" }}>
                  <rect x={3} y={3} width={60} height={60} fill="none" stroke={INK} strokeWidth={5} />
                  <polyline points="14,34 28,48 54,16" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - tick} />
                </svg>
                <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: fit(it, 700, 84, 40, 0.52), color: INK }}>{it}</div>
              </div>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};

const Caption: React.FC<CaptionProps> = ({ page }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = page.startMs + (frame / fps) * 1000;
  return (
    <div style={{ position: "absolute", bottom: SAFE.bottom, left: SAFE.side, right: SAFE.right, display: "flex", justifyContent: "center" }}>
      <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 400, fontSize: 54, lineHeight: 1.25, color: INK, textAlign: "center", whiteSpace: "pre-wrap", textShadow: "0 0 18px #ECE7DD, 0 0 8px #ECE7DD" }}>
        {page.tokens.map((tk) => (
          <span key={tk.fromMs} style={{ opacity: tk.fromMs <= t ? 1 : 0, fontWeight: tk.fromMs <= t && tk.toMs > t ? 700 : 400 }}>
            {tk.text}
          </span>
        ))}
      </div>
    </div>
  );
};

const End: React.FC<EndProps> = ({ logo, businessName, line }) => {
  const frame = useCurrentFrame();
  const ring = interpolate(frame, [2, 26], [0, 1], { ...clamp, easing: ease });
  const a = interpolate(frame, [8, 20], [0, 1], { ...clamp, easing: ease });
  const b = interpolate(frame, [16, 28], [0, 1], { ...clamp, easing: ease });
  const initials = businessName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <AbsoluteFill style={{ backgroundColor: "#12141C", justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 40, opacity: interpolate(frame, [0, 6], [0, 1], clamp) }}>
      <div style={{ position: "relative", width: 300, height: 300, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Ring size={300} progress={ring} color="#E9E4D8" width={3} />
        {logo ? <Img src={staticFile(logo)} style={{ width: 190, opacity: a }} /> : <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: 110, color: "white", opacity: a }}>{initials}</div>}
      </div>
      <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: fit(businessName, 900, 96, 54, 0.56), color: "white", textAlign: "center", padding: "0 80px", opacity: a, translate: `0px ${(1 - a) * 20}px` }}>
        {businessName}
      </div>
      {line && (
        <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 36, letterSpacing: 5, textTransform: "uppercase", color: "#CFC9BC", textAlign: "center", padding: "0 90px", opacity: b }}>
          {line}
          <div style={{ height: 3, backgroundColor: MARKER, marginTop: 14, width: `${b * 100}%` }} />
        </div>
      )}
    </AbsoluteFill>
  );
};

export const editorial: EditStyle = { label: "Editorial documentary", overlap: 8, Scene, Caption, End, grain: 0.16 };
