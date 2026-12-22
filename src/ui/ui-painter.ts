// What elements draw with: boxes, images and text in their own space, where
// (0, 0) is their top left corner.
import { Affine, AffineMatrix } from '../core/quads/affine';
import { Quad, QuadBatch, QuadColor, QuadKind, NO_CLIP, QuadClip } from '../core/quads/quad-batch';
import type { TextBlock } from '../text/text-block';
import type { TextLayout } from '../text/text-layout';
import type { TextStyle } from '../text/text-style';
import type { UiNode } from './ui-node';

/** Light or shade a control puts over what is drawn with it: a colour and how much of it. */
export type UiShade = QuadColor | null;

/**
 * Defines the style properties for a UI box, inheriting from Quad properties
 * while specifically selecting those relevant for visual styling.
 */
export type UiBoxStyle = Partial<Pick<Quad, 'color2' | 'gradient' | 'border' | 'borderColor' | 'radius' | 'fillStart' | 'fillAmount' | 'uv'>>
  & Pick<Quad, 'x' | 'y' | 'width' | 'height' | 'color'>;

/**
 * Manages the drawing of various UI elements (boxes, images, text) onto a canvas
 * using a batching system.
 */
export class UiPainter {
  readonly batch = new QuadBatch();
  /** Screen pixels per unit. */
  pixels = 1;
  /** False when some characters were left for the next frame. */
  complete = true;
  /** The element's shade. */
  shade: UiShade = null;

  private matrix: AffineMatrix = Affine.identity();
  private opacity = 1;
  private clip: QuadClip = NO_CLIP;

  /**
   * Creates an instance of UiPainter.
   * @param gl The WebGL2RenderingContext to use for drawing.
   */
  constructor(readonly gl: WebGL2RenderingContext) {}

  /**
   * Initializes the painter for a new drawing sequence.
   * @param pixels The screen pixels per unit for the current drawing context.
   */
  begin(pixels: number): void {
    this.batch.clear();
    this.pixels = pixels;
    this.complete = true;
    this.shade = null;
  }

  /**
   * Sets the transformation matrix, opacity, clipping region, and shade for the next element drawn.
   * @param node The UINode defining the transformation and properties.
   * @param shade Optional shade to apply to the element.
   */
  use(node: UiNode, shade: UiShade = null): void {
    this.matrix = node.matrix;
    this.opacity = node.opacity;
    this.clip = node.clip;
    this.shade = shade;
  }

  /**
   * Calculates the visible clipping region for an element, accounting for margins.
   * @param node The UINode defining the element's bounds.
   * @param margin The margin to subtract from the element's sides.
   * @returns The calculated QuadClip representing the visible area.
   */
  within(node: UiNode, margin: number): QuadClip {
    const inner = Affine.multiply(node.matrix, [1, 0, 0, 1, margin, 0]);
    const b = Affine.bounds(inner, Math.max(0, node.width - margin * 2), node.height), c = node.clip;
    return [Math.max(b[0], c[0]), Math.max(b[1], c[1]), Math.min(b[2], c[2]), Math.min(b[3], c[3])];
  }

  /**
   * Draws a rectangular box element.
   * @param style The style properties defining the box's appearance and position.
   * @param turn Degrees the box is turned about its centre, counterclockwise.
   */
  box(style: UiBoxStyle, turn = 0): void {
    const color = this.shaded(style.color), color2 = style.color2 ? this.shaded(style.color2) : undefined;
    const quad = { ...style, color, ...(color2 ? { color2 } : {}) };
    if (!turn) return this.batch.add(quad, this.matrix, this.opacity, this.clip);
    const { x, y, width, height } = style;
    const turned = Affine.multiply(this.matrix, Affine.about(x + width / 2, y + height / 2, turn, 1, 1, width / 2, height / 2));
    this.batch.add({ ...quad, x: 0, y: 0 }, turned, this.opacity, this.clip);
  }

  /**
   * Draws an image texture onto a styled area.
   * @param texture The WebGLTexture to draw.
   * @param style The style properties defining the area where the image is drawn.
   */
  image(texture: WebGLTexture, style: UiBoxStyle): void {
    const s = this.shade, c = style.color;
    // Light brightens it and shade darkens it: there is no colour to mix with.
    const k = (i: number) => (s ? 1 + s[3] * (s[i] * 2 - 1) : 1);
    const color = [c[0] * k(0), c[1] * k(1), c[2] * k(2), c[3]];
    this.batch.add({ ...style, color, kind: QuadKind.Image }, this.matrix, this.opacity, this.clip, texture);
  }

  /**
   * Draws a block of text using the provided layout and style.
   * @param block The TextBlock containing the text content.
   * @param style The TextStyle defining the text appearance.
   * @param layout The TextLayout defining how the text should be arranged.
   * @param x The x-coordinate offset for the text.
   * @param y The y-coordinate offset for the text.
   */
  text(block: TextBlock, style: TextStyle, layout: TextLayout, x = 0, y = 0): void {
    const matrix = x || y ? Affine.multiply(this.matrix, [1, 0, 0, 1, x, y]) : this.matrix;
    const whole = block.paint(this.batch, style, layout, { matrix, opacity: this.opacity, clip: this.clip, pixels: this.pixels });
    if (!whole) this.complete = false;
  }

  /**
   * Applies the current shade to a given color.
   * @param color The original QuadColor.
   * @returns The shaded QuadColor.
   */
  private shaded(color: QuadColor): QuadColor {
    const s = this.shade;
    if (!s || !s[3]) return color;
    const mix = (i: number) => color[i] + (s[i] - color[i]) * s[3];
    return [mix(0), mix(1), mix(2), color[3]];
  }
}