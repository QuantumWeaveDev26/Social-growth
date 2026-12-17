import React from "react";

/** Top-down sports court illustrations (portrait, viewBox 100 x 160). Original vector drawings. */
export type CourtKind = "cricket" | "pickleball" | "football" | "badminton" | "tennis" | "basketball";
export const COURT_LABEL: Record<CourtKind, string> = {
  cricket: "BOX CRICKET", pickleball: "PICKLEBALL", football: "FOOTBALL", badminton: "BADMINTON", tennis: "TENNIS", basketball: "BASKETBALL",
};

const line = { fill: "none", stroke: "#fff", strokeWidth: 0.9, strokeLinejoin: "round" as const };

export const Court: React.FC<{ kind: CourtKind; style?: React.CSSProperties; dim?: number }> = ({ kind, style, dim = 0 }) => (
  <svg viewBox="0 0 100 160" style={{ display: "block", ...style }} preserveAspectRatio="xMidYMid slice">
    {kind === "football" && <>
      <rect width="100" height="160" fill="#2E9E4F" />
      {Array.from({ length: 8 }).map((_, i) => <rect key={i} y={i * 20} width="100" height="10" fill="#289147" />)}
      <rect x="8" y="8" width="84" height="144" {...line} />
      <line x1="8" y1="80" x2="92" y2="80" {...line} />
      <circle cx="50" cy="80" r="12" {...line} /><circle cx="50" cy="80" r="0.9" fill="#fff" />
      <rect x="26" y="8" width="48" height="22" {...line} /><rect x="38" y="8" width="24" height="8" {...line} />
      <rect x="26" y="130" width="48" height="22" {...line} /><rect x="38" y="144" width="24" height="8" {...line} />
      <path d="M40 30 A12 12 0 0 0 60 30" {...line} /><path d="M40 130 A12 12 0 0 1 60 130" {...line} />
      <rect x="43" y="5" width="14" height="3" fill="none" stroke="#fff" strokeWidth="0.7" /><rect x="43" y="152" width="14" height="3" fill="none" stroke="#fff" strokeWidth="0.7" />
    </>}
    {kind === "tennis" && <>
      <rect width="100" height="160" fill="#3E8E63" />
      <rect x="14" y="12" width="72" height="136" fill="#2E66B0" />
      <rect x="14" y="12" width="72" height="136" {...line} />
      <line x1="23" y1="12" x2="23" y2="148" {...line} /><line x1="77" y1="12" x2="77" y2="148" {...line} />
      <line x1="23" y1="48" x2="77" y2="48" {...line} /><line x1="23" y1="112" x2="77" y2="112" {...line} />
      <line x1="50" y1="48" x2="50" y2="112" {...line} />
      <line x1="50" y1="12" x2="50" y2="14.5" {...line} /><line x1="50" y1="148" x2="50" y2="145.5" {...line} />
      <line x1="9" y1="80" x2="91" y2="80" stroke="#1d2a3a" strokeWidth="1.6" /><circle cx="9" cy="80" r="1.4" fill="#1d2a3a" /><circle cx="91" cy="80" r="1.4" fill="#1d2a3a" />
    </>}
    {kind === "badminton" && <>
      <rect width="100" height="160" fill="#14735A" />
      <rect x="16" y="14" width="68" height="132" fill="#1B8A6B" />
      <rect x="16" y="14" width="68" height="132" {...line} />
      <line x1="21" y1="14" x2="21" y2="146" {...line} /><line x1="79" y1="14" x2="79" y2="146" {...line} />
      <line x1="16" y1="21" x2="84" y2="21" {...line} /><line x1="16" y1="139" x2="84" y2="139" {...line} />
      <line x1="16" y1="66" x2="84" y2="66" {...line} /><line x1="16" y1="94" x2="84" y2="94" {...line} />
      <line x1="50" y1="14" x2="50" y2="66" {...line} /><line x1="50" y1="94" x2="50" y2="146" {...line} />
      <line x1="11" y1="80" x2="89" y2="80" stroke="#f4f4f4" strokeWidth="1.3" strokeDasharray="1.2 0.8" />
    </>}
    {kind === "basketball" && <>
      <rect width="100" height="160" fill="#D08A4E" />
      {Array.from({ length: 20 }).map((_, i) => <rect key={i} x={i * 5} width="2.5" height="160" fill="#C98247" />)}
      <rect x="8" y="8" width="84" height="144" {...line} />
      <line x1="8" y1="80" x2="92" y2="80" {...line} /><circle cx="50" cy="80" r="11" {...line} />
      <rect x="35" y="8" width="30" height="34" fill="#B5582E" stroke="#fff" strokeWidth="0.9" /><circle cx="50" cy="42" r="10" {...line} />
      <rect x="35" y="118" width="30" height="34" fill="#B5582E" stroke="#fff" strokeWidth="0.9" /><circle cx="50" cy="118" r="10" {...line} />
      <path d="M14 8 V20 A36 36 0 0 0 86 20 V8" {...line} /><path d="M14 152 V140 A36 36 0 0 1 86 140 V152" {...line} />
      <circle cx="50" cy="14" r="2" fill="none" stroke="#ff7a2f" strokeWidth="0.9" /><circle cx="50" cy="146" r="2" fill="none" stroke="#ff7a2f" strokeWidth="0.9" />
    </>}
    {kind === "pickleball" && <>
      <rect width="100" height="160" fill="#4C9E6E" />
      <rect x="18" y="16" width="64" height="128" fill="#2F6CB2" />
      <rect x="18" y="62" width="64" height="36" fill="#4F8FD6" />
      <rect x="18" y="16" width="64" height="128" {...line} />
      <line x1="18" y1="62" x2="82" y2="62" {...line} /><line x1="18" y1="98" x2="82" y2="98" {...line} />
      <line x1="50" y1="16" x2="50" y2="62" {...line} /><line x1="50" y1="98" x2="50" y2="144" {...line} />
      <line x1="13" y1="80" x2="87" y2="80" stroke="#1d2a3a" strokeWidth="1.5" />
    </>}
    {kind === "cricket" && <>
      <rect width="100" height="160" fill="#38A85A" />
      {Array.from({ length: 16 }).map((_, i) => <rect key={i} y={i * 10} width="100" height="5" fill="#33A055" />)}
      <rect x="40" y="38" width="20" height="84" fill="#D8C18D" />
      <line x1="40" y1="48" x2="60" y2="48" {...line} /><line x1="40" y1="112" x2="60" y2="112" {...line} />
      <line x1="40" y1="44" x2="60" y2="44" stroke="#fff" strokeWidth="0.6" /><line x1="40" y1="116" x2="60" y2="116" stroke="#fff" strokeWidth="0.6" />
      {[47.5, 50, 52.5].map((x) => <React.Fragment key={x}><rect x={x - 0.4} y="41.5" width="0.8" height="2.5" fill="#7a4a1a" /><rect x={x - 0.4} y="116" width="0.8" height="2.5" fill="#7a4a1a" /></React.Fragment>)}
      <rect x="5" y="5" width="90" height="150" rx="3" fill="none" stroke="#1f2a24" strokeWidth="1.4" strokeDasharray="2 1.4" />
      {[[5, 5], [95, 5], [5, 155], [95, 155], [5, 80], [95, 80]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" fill="#1f2a24" />)}
    </>}
    {dim > 0 && <rect width="100" height="160" fill="#fff" opacity={dim} />}
  </svg>
);

export const COURTS: CourtKind[] = ["cricket", "pickleball", "football", "badminton", "tennis", "basketball"];
