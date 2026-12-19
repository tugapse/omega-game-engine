// How a text looks, the same for texts on the screen and in the world.
import { Color } from '../core/color';
import type { TextAlign } from './text-layout';

/** The look of a text. Lengths are in the units the text is in: pixels of the interface, or metres. */
export interface TextStyle {
  text: string;
  /** A font file (`asset://…`), the name of a font the device has, or empty for the system's. */
  font: string;
  /** 100 to 900; 400 is normal, 700 bold. */
  weight: number;
  italic: boolean;
  /** Height of the characters (an em). */
  size: number;
  color: Color;
  align: TextAlign;
  /** Extra space between characters, as a part of the size. */
  letterSpacing: number;
  /** Distance between lines: 1 is the font's own. */
  lineSpacing: number;
  /** Width of the line around the characters (at most a sixth of the size). */
  outline: number;
  outlineColor: Color;
  shadow: boolean;
  shadowColor: Color;
  /** Where the shadow goes: right and down. */
  shadowOffset: { x: number; y: number };
  /** How soft its edge is. */
  shadowBlur: number;
}

/** The style's fields, to save them. */
export const TEXT_STYLE_FIELDS = [
  'text', 'font', 'weight', 'italic', 'size', 'color', 'align', 'letterSpacing', 'lineSpacing',
  'outline', 'outlineColor', 'shadow', 'shadowColor', 'shadowOffset', 'shadowBlur',
] as const satisfies readonly (keyof TextStyle)[];
