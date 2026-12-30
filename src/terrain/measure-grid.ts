// A ground that measures: ten by ten metres, a line each metre, a stronger one
// at five and at ten, and the metres written along two sides. For laying out a
// scene before its ground has a look. Pure TypeScript, tested in Node.
import type { GroundTexture } from './terrain-textures';

/** Metres across the texture: the tiling it needs for its numbers to be true. */
export const MEASURE_GRID_METRES = 10;

/** Digits and the m, seven rows of five bits. */
const GLYPHS: Record<string, readonly number[]> = {
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14], '2': [14, 17, 1, 2, 4, 8, 31], '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14], '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12], m: [0, 0, 26, 21, 21, 21, 21],
};
/** Side of a glyph's dot (m), and how far a number is from its lines. */
const DOT = 0.055, GAP = 0.09;
/** Under this many texels a metre, the numbers would be blots. */
const READABLE = 24;
const SAMPLES = 3;

const PLAIN = [0.4, 0.415, 0.435], OTHER = [0.375, 0.39, 0.41], INK = [0.78, 0.8, 0.83];

/** Draws the ground that measures. */
export class MeasureGrid {
  /**
   * The texture; x grows to the right and z down, so it reads right looking along -z.
   * @param size Its side in texels.
   */
  static texture(size: number): GroundTexture {
    const albedo = new Uint8Array(size * size * 4), normal = new Uint8Array(size * size * 4), texel = MEASURE_GRID_METRES / size;
    const labels = 1 / texel >= READABLE;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let ink = 0;
        for (let k = 0; k < SAMPLES * SAMPLES; k++) {
          const mx = (x + ((k % SAMPLES) + 0.5) / SAMPLES) * texel, mz = (y + (Math.floor(k / SAMPLES) + 0.5) / SAMPLES) * texel;
          ink += Math.max(MeasureGrid.line(mx, texel), MeasureGrid.line(mz, texel), labels ? MeasureGrid.label(mx, mz) : 0);
        }
        ink /= SAMPLES * SAMPLES;
        const base = (Math.floor(x * texel) + Math.floor(y * texel)) % 2 ? OTHER : PLAIN, i = (y * size + x) * 4;
        for (let c = 0; c < 3; c++) albedo[i + c] = Math.round((base[c] + (INK[c] - base[c]) * ink) * 255);
        albedo[i + 3] = 128;
        normal.set([128, 128, 255, 242], i);
      }
    }
    return { size, albedo, normal };
  }

  /** How strongly a line is drawn at this many metres along a side. */
  private static line(m: number, texel: number): number {
    const nearest = Math.round(m), away = Math.abs(m - nearest), major = nearest % MEASURE_GRID_METRES === 0, middle = nearest % 5 === 0;
    const half = Math.max(major ? 0.035 : middle ? 0.022 : 0.012, texel * (major ? 1 : 0.5));
    return away < half ? (major ? 1 : middle ? 0.85 : 0.55) : 0;
  }

  /** The numbers: along the sides where x and z are 0, each just after its line. */
  private static label(x: number, z: number): number {
    const column = Math.floor(x), row = Math.floor(z);
    if (row > 0 && column > 0) return 0;
    const text = row === 0 && column === 0 ? '10m' : `${row === 0 ? column : row}m`;
    const dx = Math.floor((x - column - GAP) / DOT), dy = Math.floor((z - row - GAP) / DOT);
    if (dx < 0 || dy < 0 || dy > 6) return 0;
    const at = Math.floor(dx / 6), bit = dx % 6;
    return at < text.length && bit < 5 && (GLYPHS[text[at]][dy] >> (4 - bit)) & 1 ? 1 : 0;
  }
}
