// Characters drawn by the browser on a 2D canvas: any font it knows, and any
// alphabet that font has.

/** Size characters are drawn at before becoming distances (px). */
export const GLYPH_SIZE = 48;
/** How far from the edge distances are kept (px), so the widest outline. The shader has the same number. */
export const GLYPH_SPREAD = 8;

/**
 * A drawn character. Its box is in pixels at GLYPH_SIZE, from the pen on the baseline, y down.
 * @interface
 */
export interface GlyphImage {
  /** The left coordinate of the glyph box in pixels. */
  left: number;
  /** The top coordinate of the glyph box in pixels. */
  top: number;
  /** The width of the glyph box in pixels. */
  width: number;
  /** The height of the glyph box in pixels. */
  height: number;
  /** How much of each pixel is covered (0 to 255). */
  coverage: Uint8Array;
}

/**
 * What draws characters and measures them, in pixels at GLYPH_SIZE.
 * @interface
 */
export interface GlyphSource {
  /**
   * Retrieves the font's height over and under the baseline.
   * @param font The font string to measure.
   * @returns An object containing the ascent and descent values.
   */
  metrics(font: string): { ascent: number; descent: number };
  /**
   * Calculates how far the pen moves after rendering a given text string.
   * @param font The font string to use for measurement.
   * @param text The text string to measure.
   * @returns The total advance distance in pixels.
   */
  advance(font: string, text: string): number;
  /**
   * Draws a single character and returns its pixel data.
   * @param font The font string to use for drawing.
   * @param character The character to draw.
   * @returns A GlyphImage object containing pixel data, or null if the character has no pixels (e.g., a space).
   */
  draw(font: string, character: string): GlyphImage | null;
}

/**
 * The browser's own 2D canvas implementation for glyph sourcing.
 * Implements GlyphSource to provide font metrics and character drawing capabilities using the browser's Canvas API.
 * @class
 */
export class CanvasGlyphSource implements GlyphSource {
  private context: CanvasRenderingContext2D | null = null;
  private font = '';

  /**
   * @param font The font string to measure.
   * @returns An object containing the ascent and descent values.
   */
  metrics(font: string): { ascent: number; descent: number } {
    const m = this.use(font).measureText('Mg');
    return { ascent: m.fontBoundingBoxAscent ?? GLYPH_SIZE * 0.9, descent: m.fontBoundingBoxDescent ?? GLYPH_SIZE * 0.25 };
  }

  /**
   * @param font The font string to use for measurement.
   * @param text The text string to measure.
   * @returns The total advance distance in pixels.
   */
  advance(font: string, text: string): number {
    return this.use(font).measureText(text).width;
  }

  /**
   * @param font The font string to use for drawing.
   * @param character The character to draw.
   * @returns A GlyphImage object containing pixel data, or null if the character has no pixels (e.g., a space).
   */
  draw(font: string, character: string): GlyphImage | null {
    const c = this.use(font), m = c.measureText(character);
    const left = Math.floor(-m.actualBoundingBoxLeft), right = Math.ceil(m.actualBoundingBoxRight);
    const top = Math.floor(-m.actualBoundingBoxAscent), bottom = Math.ceil(m.actualBoundingBoxDescent);
    if (right <= left || bottom <= top) return null;
    const pad = GLYPH_SPREAD, width = right - left + pad * 2, height = bottom - top + pad * 2;
    if (c.canvas.width < width || c.canvas.height < height) {
      c.canvas.width = Math.max(c.canvas.width, width);
      c.canvas.height = Math.max(c.canvas.height, height);
      // Resizing forgets the settings.
      this.font = '';
      this.use(font);
    }
    c.clearRect(0, 0, width, height);
    c.fillText(character, pad - left, pad - top);
    const pixels = c.getImageData(0, 0, width, height).data;
    const coverage = new Uint8Array(width * height);
    for (let i = 0; i < coverage.length; i++) coverage[i] = pixels[i * 4 + 3];
    return { left: left - pad, top: top - pad, width, height, coverage };
  }

  /**
   * Ensures the rendering context and font settings are correctly initialized or updated.
   * @param font The font string to use.
   * @returns The initialized CanvasRenderingContext2D.
   * @private
   */
  private use(font: string): CanvasRenderingContext2D {
    if (!this.context) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = GLYPH_SIZE * 2;
      this.context = canvas.getContext('2d', { willReadFrequently: true })!;
    }
    if (this.font !== font) {
      this.context.font = font;
      this.context.textBaseline = 'alphabetic';
      this.context.fillStyle = '#fff';
      this.font = font;
    }
    return this.context;
  }
}