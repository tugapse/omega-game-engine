// Flat rectangles drawn together: panels, images and characters. Each one is an
// instance of the same four corners, and all of them share a shader, so a whole
// screen of interface takes one draw for each image it shows.
import { AffineMatrix } from './affine';

/** Floats of an instance: nine vec4 (quad.vert reads them in this order). */
export const QUAD_FLOATS = 36;

/**
 * Defines the type of rectangle being drawn.
 */
export enum QuadKind {
  /** A plain box: rounded corners, border, gradient. */
  Box = 0,
  /** The same with an image on it. */
  Image = 1,
  /** A character of the glyph atlas. */
  Glyph = 2,
}

/**
 * Defines the direction of the gradient fill.
 */
export enum QuadGradient {
  None = 0,
  Vertical = 1,
  Horizontal = 2,
}

/**
 * Represents a color as an array-like structure: [red, green, blue, alpha].
 */
export type QuadColor = ArrayLike<number>;
/**
 * Defines the clipping region: [left, top, right, bottom] in the batch's space; nothing is drawn outside.
 */
export type QuadClip = [number, number, number, number];

/**
 * A rectangle to draw. What is not set takes the value of {@link QuadBatch.quad}.
 */
export interface Quad {
  kind: QuadKind;
  x: number;
  y: number;
  width: number;
  height: number;
  color: QuadColor;
  /** Part of the texture: left, top, right, bottom (0 to 1). */
  uv: [number, number, number, number];
  /** The gradient's end, or a character's outline. */
  color2: QuadColor;
  gradient: QuadGradient;
  borderColor: QuadColor;
  border: number;
  radius: number;
  /** Where a radial fill starts (turns, clockwise from the top) and how much of it there is (negative: the other way). */
  fillStart: number;
  fillAmount: number;
  /** A character: its page, its outline and how soft its edge is (px of the atlas). */
  page: number;
  outline: number;
  softness: number;
}

const WHITE = [1, 1, 1, 1], CLEAR = [0, 0, 0, 0];
const DEFAULTS: Quad = {
  kind: QuadKind.Box, x: 0, y: 0, width: 0, height: 0, color: WHITE, uv: [0, 0, 1, 1], color2: CLEAR,
  gradient: QuadGradient.None, borderColor: CLEAR, border: 0, radius: 0, fillStart: 0, fillAmount: 1, page: 0, outline: 0, softness: 0,
};
export const NO_CLIP: QuadClip = [-1e9, -1e9, 1e9, 1e9];

/**
 * Instances drawn with one texture.
 */
export interface QuadRun {
  texture: WebGLTexture | null;
  first: number;
  count: number;
}

/**
 * Collects rectangles, in the order they are drawn.
 */
export class QuadBatch {
  data = new Float32Array(QUAD_FLOATS * 64);
  count = 0;
  readonly runs: QuadRun[] = [];
  /** Goes up whenever the contents change: the GPU's copy is renewed then. */
  version = 0;

  /** A quad with everything at its usual value. */
  static get quad(): Quad {
    return { ...DEFAULTS };
  }

  /**
   * Clears the batch, resetting the draw count and incrementing the version.
   */
  clear(): void {
    this.count = 0;
    this.runs.length = 0;
    this.version++;
  }

  /**
   * Adds a rectangle over the ones before it.
   * @param quad What to draw.
   * @param matrix From its space to the batch's.
   * @param opacity Multiplies its alpha.
   * @param clip Where it can be seen.
   * @param texture Its image (for {@link QuadKind.Image}).
   */
  add(quad: Partial<Quad>, matrix: AffineMatrix, opacity = 1, clip: QuadClip = NO_CLIP, texture: WebGLTexture | null = null): void {
    const q: Quad = { ...DEFAULTS, ...quad };
    if (opacity <= 0 || q.width <= 0 || q.height <= 0) return;
    if ((this.count + 1) * QUAD_FLOATS > this.data.length) this.grow();
    const d = this.data, o = this.count * QUAD_FLOATS, [a, b, c, e, tx, ty] = matrix;
    d[o] = a; d[o + 1] = b; d[o + 2] = c; d[o + 3] = e;
    d[o + 4] = a * q.x + c * q.y + tx; d[o + 5] = b * q.x + e * q.y + ty;
    d[o + 6] = q.width; d[o + 7] = q.height;
    d.set(q.uv, o + 8);
    QuadBatch.color(d, o + 12, q.color, opacity);
    QuadBatch.color(d, o + 16, q.color2, opacity);
    QuadBatch.color(d, o + 20, q.borderColor, opacity);
    d[o + 24] = q.radius; d[o + 25] = q.border; d[o + 26] = q.gradient; d[o + 27] = q.kind;
    if (q.kind === QuadKind.Glyph) {
      d[o + 28] = q.page; d[o + 29] = q.outline; d[o + 30] = q.softness; d[o + 31] = 0;
    } else {
      d[o + 28] = q.fillStart; d[o + 29] = q.fillAmount; d[o + 30] = 0; d[o + 31] = 0;
    }
    d.set(clip, o + 32);
    this.extendRun(q.kind === QuadKind.Image ? texture : undefined);
    this.count++;
  }

  /**
   * Quads without an image of their own go with whatever run they are in.
   * @param texture The texture associated with the quad, if any.
   */
  private extendRun(texture: WebGLTexture | null | undefined): void {
    const run = this.runs[this.runs.length - 1];
    if (run && (texture === undefined || run.texture === texture || run.texture === null)) {
      if (texture !== undefined) run.texture = texture;
      run.count++;
    } else this.runs.push({ texture: texture ?? null, first: this.count, count: 1 });
  }

  /**
   * Helper function to set color components in the data buffer, applying opacity.
   * @param out The Float32Array buffer.
   * @param at The starting index for the color components.
   * @param color The color array [r, g, b, a].
   * @param opacity The overall opacity multiplier.
   */
  private static color(out: Float32Array, at: number, color: QuadColor, opacity: number): void {
    out[at] = color[0];
    out[at + 1] = color[1];
    out[at + 2] = color[2];
    out[at + 3] = color[3] * opacity;
  }

  /**
   * Doubles the size of the internal data buffer when it runs out of space.
   */
  private grow(): void {
    const data = new Float32Array(this.data.length * 2);
    data.set(this.data);
    this.data = data;
  }
}