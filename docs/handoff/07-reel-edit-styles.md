# Reel edit styles

Client reels render with Remotion (`video/`, composition `ReelShort`). Besides the original **studio** look,
`ReelShort` takes `editStyle` with five full re-edits, modelled on short-form motion-design reels the owner
shared from Pinterest (techniques only; no footage, music or artwork from them is used).

| style | look | signature moves |
|---|---|---|
| `mono` | monochrome paper, grain, grid | words blur in one by one, small line + big keyword, greyscale photo flies in with motion blur, magnifier lens sweeps over the keyword, list beats as dark bars, scramble-text end card |
| `punch` | hard cuts, cream ↔ black | words slam in one at a time, keyword big in the brand colour (glowing on black), tilted photo on a drawn swoosh, halftone photo on black, emoji sticker pop, ticked value card, shake on every cut |
| `kinetic` | type only, brand colour ↔ black | each spoken word snaps in huge with vertical motion blur, hook beats open with the keyword stacked ×9, circle wipes from a swinging pendulum dot, small circle photo, logo pop |
| `editorial` | documentary / newspaper paper | serif headline with a yellow highlighter sweep on the keyword, photo print with slow 3D camera tilt or circle portrait with drawn ring, count-up numbers, ticking checklist, typewriter captions, navy end card |
| `collage` | grey studio collage | brand-colour circle / bar shapes, tilted polaroids with deep shadow, keyword as stacked outline type, viewfinder brackets, whip-pan transitions, block-highlight captions, hand-drawn signature end card |

## Beat text conventions (all styles)
- `*word*` picks the keyword (otherwise the longest word is used). The studio look strips the asterisks.
- `Price | Photo | WhatsApp` (or one item per line) makes a list beat (bars / ticked card / checklist).
- An emoji in the text becomes a sticker (punch). A number ("3x", "70%", "1,200") counts up (editorial).

## Choosing the style
`engine.renderReel` passes `editStyle` from the client's `details.reelStyle`, else env `REEL_EDIT_STYLE`,
else `studio`. `mix` picks one of the five per reel (stable per item, so a re-render keeps it).
No UI picker yet; set `reelStyle` in the client's details JSON to try one.

## Samples
`cd video && python3 scripts/style_samples.py [style ...] --browser <chrome-headless-shell>` renders
`out/samples/<style>.mp4` with placeholder photos and a synthetic pad (no AI calls). The sample voice
is replaced by fake word timings, so captions are not lip-synced to anything.

Note: editorial and collage render slower (3D transforms, blur, grain).
