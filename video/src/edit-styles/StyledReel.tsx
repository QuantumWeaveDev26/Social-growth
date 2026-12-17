import React, { useMemo } from "react";
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { createTikTokStyleCaptions } from "@remotion/captions";
import type { ReelShortProps } from "../ReelShort";
import { Grain, SAFE, clamp, parseText } from "./common";
import { EDIT_STYLES, type EditStyleName } from "./index";

/** Reel renderer for the Pinterest-inspired edit styles. Same props and timing as the studio reel. */
export const StyledReel: React.FC<ReelShortProps & { editStyle: Exclude<EditStyleName, "studio"> }> = (p) => {
  const { fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const S = EDIT_STYLES[p.editStyle];
  const { pages } = useMemo(() => createTikTokStyleCaptions({ captions: p.captions, combineTokensWithinMilliseconds: 1100 }), [p.captions]);
  const parsed = useMemo(() => p.beats.map((b) => parseText(b.text || "")), [p.beats]);
  const endStart = Math.round(p.durationSec * fps);
  const bed = p.musicVolume ?? 0.12;
  const musicVol = (f: number) => {
    const fadeIn = interpolate(f, [0, 10], [0, 1], clamp);
    const lift = interpolate(f, [endStart - 6, endStart + 6], [bed, Math.min(0.4, bed * 3)], clamp);
    const fadeOut = interpolate(f, [durationInFrames - 20, durationInFrames - 1], [1, 0], clamp);
    return fadeIn * lift * fadeOut;
  };
  const beatStarts = p.beats.map((b) => Math.round(b.startSec * fps));
  const beatAt = (f: number) => {
    let i = 0;
    beatStarts.forEach((s, k) => {
      if (s <= f) i = k;
    });
    return i;
  };
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Audio src={staticFile(p.audio)} />
      {p.music && <Audio src={staticFile(p.music)} volume={musicVol} />}
      {p.beats.map((b, i) => {
        const from = beatStarts[i];
        const to = i < p.beats.length - 1 ? beatStarts[i + 1] : endStart;
        const cutAt = Math.max(1, to - from);
        const len = cutAt + (i < p.beats.length - 1 ? S.overlap : 0);
        return (
          <Sequence key={i} from={from} durationInFrames={len}>
            <S.Scene beat={b} parsed={parsed[i]} index={i} len={len} cutAt={cutAt} first={i === 0} accent={p.accent} />
          </Sequence>
        );
      })}
      {S.Caption &&
        pages.map((pg, i) => {
          const from = Math.round((pg.startMs / 1000) * fps);
          const next = pages[i + 1];
          const to = Math.min(endStart, next ? Math.round((next.startMs / 1000) * fps) : endStart);
          if (to <= from) return null;
          const C = S.Caption!;
          return (
            <Sequence key={`c${i}`} from={from} durationInFrames={to - from}>
              <C page={pg} accent={p.accent} beatIndex={beatAt(from)} beatAt={(ms) => beatAt(Math.round((ms / 1000) * fps))} />
            </Sequence>
          );
        })}
      {S.Overlay && frame < endStart && <S.Overlay captions={p.captions} beats={p.beats} accent={p.accent} endStart={endStart} />}
      {p.progressBar !== false && S.progressBar !== false && frame < endStart && (
        <div style={{ position: "absolute", top: 0, left: 0, height: 8, width: `${(frame / Math.max(1, endStart)) * 100}%`, backgroundColor: p.accent, opacity: 0.9 }} />
      )}
      {p.logo && frame < endStart && <Img src={staticFile(p.logo)} style={{ position: "absolute", left: SAFE.side - 30, top: 46, width: 110, opacity: 0.9 }} />}
      <Sequence from={endStart} durationInFrames={Math.max(1, durationInFrames - endStart)}>
        <S.End accent={p.accent} logo={p.logo} businessName={p.businessName} line={p.cta || p.cover} />
      </Sequence>
      {S.grain ? <Grain opacity={S.grain} blend="overlay" /> : null}
    </AbsoluteFill>
  );
};
