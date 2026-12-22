/**
 * @fileoverview Defines the structure and properties for styling text elements,
 * used consistently across both the graphical interface and in-world text displays.
 */
// How a text looks, the same for texts on the screen and in the world.
import { Color } from '../core/color';
import type { TextAlign } from './text-layout';

/**
 * @interface TextStyle
 * @description The look of a text. Lengths are in the units the text is in: pixels of the interface, or metres.
 * @property {string} text - The actual string content of the text.
 * @property {string} font - A font file (`asset://...`), the name of a font the device has, or empty for the system's.
 * @property {number} weight - Font weight, ranging from 100 to 900; 400 is normal, 700 bold.
 * @property {boolean} italic - Whether the text should be rendered in italics.
 * @property {number} size - The height of the characters (an em).
 * @property {Color} color - The primary color of the text.
 * @property {TextAlign} align - The horizontal alignment of the text.
 * @property {number} letterSpacing - Extra space between characters, as a part of the size.
 * @property {number} lineSpacing - Distance between lines: 1 is the font's own.
 * @property {number} outline - Width of the line around the characters (at most a sixth of the size).
 * @property {Color} outlineColor - The color used for the text outline.
 * @property {boolean} shadow - Whether a text shadow should be applied.
 * @property {Color} shadowColor - The color of the text shadow.
 * @property {{x: number; y: number}} shadowOffset - Where the shadow goes: right and down.
 * @property {number} shadowBlur - How soft its edge is.
 */
export interface TextStyle {
  text: string;
  /** A font file (`asset://...`), the name of a font the device has, or empty for the system's. */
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

/**
 * @constant TEXT_STYLE_FIELDS
 * @description An array listing all fields within the TextStyle interface that are intended to be saved or serialized.
 * @type {readonly (keyof TextStyle)[]}
 */
export const TEXT_STYLE_FIELDS = [
  'text', 'font', 'weight', 'italic', 'size', 'color', 'align', 'letterSpacing', 'lineSpacing',
  'outline', 'outlineColor', 'shadow', 'shadowColor', 'shadowOffset', 'shadowBlur',
] as const satisfies readonly (keyof TextStyle)[];