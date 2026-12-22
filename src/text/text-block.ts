// A text ready to draw: laid out again only when something about it changed, and
// turned into the quads of its characters.
import { Affine, AffineMatrix } from '../core/quads/affine';
import { QuadBatch, QuadClip, QuadColor, QuadKind } from '../core/quads/quad-batch';
import { Font, Glyph } from './font';
import { ATLAS_SIZE } from './glyph-atlas';
import { GLYPH_SIZE, GLYPH_SPREAD } from './glyph-source';
import { TextLayout, TextLayoutOptions } from './text-layout';
import type { TextStyle } from './text-style';

/** The part of the layout that does not come from the style. */
export type TextBox = Pick<TextLayoutOptions, 'width' | 'height' | 'wrap' | 'overflow' | 'verticalAlign' | 'minSize'>;

/**
 * Defines the parameters necessary for painting a text block onto the screen.
 */
export interface TextPaint {
  /** The transformation matrix applied to the text. */
  matrix: AffineMatrix;
  /** Optional opacity multiplier. */
  opacity?: number;
  /** Optional clipping region for the text. */
  clip?: QuadClip;
  /** Multiplies the colour of the text. */
  tint?: QuadColor;
  /** Screen pixels per unit: lines are placed on whole pixels. */
  pixels?: number;
}

/**
 * One text's layout and quads. Manages the calculation and rendering data for a block of text.
 */
export class TextBlock {
  private key = '';
  private kept: TextLayout | null = null;
  private font: Font | null = null;

  /**
   * The layout of a text, worked out again only when it changed.
   * @param style The text and its look.
   * @param box Where it has to fit.
   * @returns Null while its font loads.
   */
  layout(style: TextStyle, box: TextBox = {}): TextLayout | null {
    const font = (this.font = Font.get(style));
    if (!font.ready) return null;
    const key = [
      style.font, style.weight, style.italic, style.size, style.align, style.letterSpacing, style.lineSpacing,
      box.width, box.height, box.wrap, box.overflow, box.verticalAlign, box.minSize, style.text,
    ].join('|');
    if (key !== this.key || !this.kept) {
      this.kept = TextLayout.of(String(style.text ?? ''), font, {
        ...box, size: style.size, align: style.align, letterSpacing: style.letterSpacing, lineSpacing: style.lineSpacing,
      });
      this.key = key;
    }
    return this.kept;
  }

  /**
   * Adds a text's characters to a batch.
   * @param batch Where they go.
   * @param style Its look.
   * @param layout Its layout.
   * @param paint Where it is.
   * @returns False when some characters wait for the next frame to be drawn.
   */
  paint(batch: QuadBatch, style: TextStyle, layout: TextLayout, paint: TextPaint): boolean {
    const font = this.font!;
    const glyphs: { glyph: Glyph; x: number; y: number }[] = [];
    let complete = true;
    for (const g of layout.glyphs) {
      const glyph = font.glyph(g.character);
      if (!glyph) complete = false;
      else if (glyph.slot) glyphs.push({ glyph, x: g.x, y: g.y });
    }
    const size = layout.size, unit = GLYPH_SIZE / size;
    const matrix = TextBlock.snapped(paint, layout);
    const tint = paint.tint ?? [1, 1, 1, 1];
    const add = (glyph: Glyph, x: number, y: number, color: QuadColor, outline: number, softness: number, color2?: QuadColor) => {
      const s = glyph.slot!;
      batch.add({
        kind: QuadKind.Glyph,
        x: x + glyph.left * size, y: y + glyph.top * size, width: glyph.width * size, height: glyph.height * size,
        uv: [s.x / ATLAS_SIZE, s.y / ATLAS_SIZE, (s.x + s.width) / ATLAS_SIZE, (s.y + s.height) / ATLAS_SIZE],
        page: s.page, color, outline, softness, ...(color2 ? { color2 } : {}),
      }, matrix, paint.opacity, paint.clip);
    };
    const times = (c: QuadColor): QuadColor => [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2], c[3] * tint[3]];
    const outline = Math.min(Math.max(0, style.outline) * unit, GLYPH_SPREAD - 1);
    if (style.shadow) {
      const color = style.shadowColor.toVec4(), soft = Math.min(Math.max(0, style.shadowBlur) * unit, GLYPH_SPREAD * 2 - 2);
      const { x, y } = style.shadowOffset;
      // The outline casts it too.
      for (const g of glyphs) add(g.glyph, g.x + x, g.y + y, outline > 0 ? color : times(color), outline, soft, color);
    }
    const color = times(style.color.toVec4()), around = times(style.outlineColor.toVec4());
    // All the outlines first: one character's would cover the one before it.
    if (outline > 0) for (const g of glyphs) add(g.glyph, g.x, g.y, around, outline, 0, around);
    for (const g of glyphs) add(g.glyph, g.x, g.y, color, 0, 0);
    return complete;
  }

  /** Moved so that the first line stands on a whole pixel: small text is sharper. */
  private static snapped(paint: TextPaint, layout: TextLayout): AffineMatrix {
    const m = paint.matrix, pixels = paint.pixels, first = layout.glyphs[0];
    if (!pixels || !first || m[1] || m[2]) return m;
    const y = Affine.apply(m, 0, first.y)[1] * pixels;
    return [m[0], m[1], m[2], m[3], m[4], m[5] + (Math.round(y) - y) / pixels];
  }
}