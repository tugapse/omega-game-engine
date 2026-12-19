// Characters drawn by the browser on a 2D canvas: any font it knows, and any
// alphabet that font has.

/** Size characters are drawn at before becoming distances (px). */
export const GLYPH_SIZE = 48;
/** How far from the edge distances are kept (px), so the widest outline. The shader has the same number. */
export const GLYPH_SPREAD = 8;

/** A drawn character. Its box is in pixels at GLYPH_SIZE, from the pen on the baseline, y down. */
export interface GlyphImage {
  left: number;
  top: number;
  width: number;
  height: number;
  /** How much of each pixel is covered (0 to 255). */
  coverage: Uint8Array;
}

/** What draws characters and measures them, in pixels at GLYPH_SIZE. */
export interface GlyphSource {
  /** The font's height over and under the baseline. */
  metrics(font: string): { ascent: number; descent: number };
  /** How far the pen moves after a text. */
  advance(font: string, text: string): number;
  /** A character's pixels, or null when it has none (a space). */
  draw(font: string, character: string): GlyphImage | null;
}

/** The browser's own 2D canvas. */
export class CanvasGlyphSource implements GlyphSource {
  private context: CanvasRenderingContext2D | null = null;
  private font = '';

  metrics(font: string): { ascent: number; descent: number } {
    const m = this.use(font).measureText('Mg');
    return { ascent: m.fontBoundingBoxAscent ?? GLYPH_SIZE * 0.9, descent: m.fontBoundingBoxDescent ?? GLYPH_SIZE * 0.25 };
  }

  advance(font: string, text: string): number {
    return this.use(font).measureText(text).width;
  }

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
