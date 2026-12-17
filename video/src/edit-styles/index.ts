import type { EditStyle } from "./common";
import { mono } from "./mono";
import { punch } from "./punch";
import { kinetic } from "./kinetic";
import { editorial } from "./editorial";
import { collage } from "./collage";

/**
 * Edit styles for ReelShort (prop `editStyle`). "studio" is the original look.
 *  - mono:      monochrome paper look, blur-in mixed-weight type, fly-in photo with motion blur, lens reveal, scramble end card
 *  - punch:     hard cuts alternating cream / black, keyword in accent with glow, halftone photos, swoosh line, emoji stickers
 *  - kinetic:   type-only, one spoken word at a time on solid brand colour, stacked-word hooks, circle wipes, pendulum dot
 *  - editorial: documentary paper look, serif type, highlighter sweeps, 3D photo tilt, circle portrait, count-up numbers, checklists
 *  - collage:   grey studio collage, accent circle / bar shapes, tilted polaroid cut-outs, outline type, whip-pan transitions
 */
export const EDIT_STYLES = { mono, punch, kinetic, editorial, collage } satisfies Record<string, EditStyle>;
export type EditStyleName = "studio" | keyof typeof EDIT_STYLES;
export const EDIT_STYLE_NAMES: EditStyleName[] = ["studio", "mono", "punch", "kinetic", "editorial", "collage"];
