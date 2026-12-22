// An image, whole, cut to its box, or stretched only in its middle (a frame
// keeps its corners). It can be filled in part: bars, dials, cooldowns.
import { Color } from '../core/color';
import { Resources } from '../core/resources/resources';
import { RenderTexture } from '../textures/render-texture';
import type { Texture } from '../textures/texture';
import type { ResourceHandle } from '../core/resources/resource-cache';
import { UiElement } from './ui-element';
import type { UiNode } from './ui-node';
import type { UiPainter } from './ui-painter';
import type { UiBox, UiPoint } from './ui-rect';
import type { UiSides } from './ui-layout';

/** How an image takes its box: stretched, all of it inside, covering it, or in nine slices. */
export type UiImageFit = 'stretch' | 'contain' | 'cover' | 'slice';
/** Where a part-filled image starts from, or the way it goes round. */
export type UiFill = 'none' | 'left' | 'right' | 'top' | 'bottom' | 'clockwise' | 'counterclockwise';

type Uv = [number, number, number, number];

/**
 * Represents a UI element that displays an image. It supports various fitting modes
 * (stretch, contain, cover, slice) and partial filling effects.
 */
export class UiImage extends UiElement {
  /**
   * Creates a new instance of UiImage.
   * @returns {UiImage} A new UiImage instance.
   */
  static override instanciate(): UiImage {
    return new UiImage();
  }

  protected override _className = 'UiImage';
  override blocksPointer = true;

  /** The image source: `asset://...`, a URL, or a camera's render texture. */
  texture = '';
  /** Multiplies the image color. */
  color = new Color(1, 1, 1);
  /** How the image fits its bounding box. Defaults to 'stretch'. */
  fit: UiImageFit = 'stretch';
  /** Defines the size of the nine slices for 'slice' fitting. */
  slice: UiSides = { left: 16, top: 16, right: 16, bottom: 16 };
  /** Scaling factor applied to slice dimensions relative to the image size. */
  sliceScale = 1;
  /** Radius for rounded corners. */
  radius = 0;
  /** Defines how the image is filled when partially visible (e.g., for bars). */
  fill: UiFill = 'none';
  /** The visible portion of the image, ranging from 0 (none) to 1 (full). */
  amount = 1;

  private _uri = '';
  private _loading = false;
  private _handle: ResourceHandle<Texture> | null = null;

  /**
   * @returns {readonly string[]} An array of fields that should be saved when serializing the element.
   */
  override get savedFields(): readonly string[] {
    return ['texture', 'color', 'fit', 'slice', 'sliceScale', 'radius', 'fill', 'amount', 'blocksPointer'];
  }

  /**
   * Determines the size of the texture resource if available.
   * @returns {UiPoint | null} The dimensions of the texture, or null if not loaded.
   */
  override fitSize(): UiPoint | null {
    const t = this._handle?.value;
    return t?.width ? { x: t.width, y: t.height } : null;
  }

  /**
   * Renders the image onto the painter context.
   * @param {UiPainter} painter The painter context used for drawing.
   * @param {UiNode} node The node defining the bounding box for this element.
   */
  override paint(painter: UiPainter, node: UiNode): void {
    this.load(painter.gl);
    const color = this.color.toVec4(), box = { x: 0, y: 0, width: node.width, height: node.height };
    if (!this.texture) return painter.box({ ...this.filled(box, [0, 0, 1, 1]), color, radius: this.radius });
    const t = this._handle?.value;
    // Nothing while it loads: a white box would flash.
    if (!t?.glTexture) return;
    const draw = (b: UiBox, uv: Uv, radius = 0) => {
      // A camera's picture is upside down.
      const own: Uv = t instanceof RenderTexture ? [uv[0], 1 - uv[1], uv[2], 1 - uv[3]] : uv;
      painter.image(t.glTexture!, { ...this.filled(b, own), color, radius });
    };
    if (this.fit === 'slice') return this.nineSlices(box, t.width, t.height, draw);
    const { box: placed, uv } = UiImage.fitted(this.fit, box, t.width, t.height);
    draw(placed, uv, this.radius);
  }

  /**
   * Releases the loaded texture resource handle and resets the state.
   */
  override destroy(): void {
    this._handle?.release();
    this._handle = null;
    this._uri = '';
    super.destroy();
  }

  /**
   * Calculates the resulting bounding box and UV coordinates based on the fitting strategy.
   * @param {UiImageFit} fit The fitting mode to use.
   * @param {UiBox} box The target bounding box.
   * @param {number} width The source texture width.
   * @param {number} height The source texture height.
   * @returns {{ box: UiBox; uv: Uv }} An object containing the placed box and the corresponding UV coordinates.
   */
  static fitted(fit: UiImageFit, box: UiBox, width: number, height: number): { box: UiBox; uv: Uv } {
    if ((fit !== 'contain' && fit !== 'cover') || !width || !height || !box.width || !box.height) return { box, uv: [0, 0, 1, 1] };
    const wide = width / height / (box.width / box.height);
    if (fit === 'contain') {
      const w = wide > 1 ? box.width : box.width * wide, h = wide > 1 ? box.height / wide : box.height;
      return { box: { x: box.x + (box.width - w) / 2, y: box.y + (box.height - h) / 2, width: w, height: h }, uv: [0, 0, 1, 1] };
    }
    const u = wide > 1 ? 1 / wide : 1, v = wide > 1 ? 1 : wide;
    return { box, uv: [(1 - u) / 2, (1 - v) / 2, (1 + u) / 2, (1 + v) / 2] };
  }

  /**
   * Adjusts the bounding box and UV coordinates based on the fill amount and fill direction.
   * @param {UiBox} box The original bounding box.
   * @param {Uv} uv The original UV coordinates.
   * @returns {UiBox & { uv: Uv; fillAmount?: number; fillStart?: number }} The modified box and UVs, potentially including fill metadata.
   */
  private filled(box: UiBox, uv: Uv): UiBox & { uv: Uv; fillAmount?: number; fillStart?: number } {
    const a = Math.min(1, Math.max(0, this.amount)), { x, y, width, height } = box, [l, t, r, b] = uv;
    switch (this.fill) {
      case 'left': return { x, y, width: width * a, height, uv: [l, t, l + (r - l) * a, b] };
      case 'right': return { x: x + width * (1 - a), y, width: width * a, height, uv: [r - (r - l) * a, t, r, b] };
      case 'top': return { x, y, width, height: height * a, uv: [l, t, r, t + (b - t) * a] };
      case 'bottom': return { x, y: y + height * (1 - a), width, height: height * a, uv: [l, b - (b - t) * a, r, b] };
      case 'clockwise': return { ...box, uv, fillAmount: a };
      case 'counterclockwise': return { ...box, uv, fillAmount: -a };
      default: return { ...box, uv };
    }
  }

  /**
   * Draws the image using a nine-slice technique.
   * @param {UiBox} box The target bounding box.
   * @param {number} width The source texture width.
   * @param {number} height The source texture height.
   * @param {(b: UiBox, uv: Uv) => void} draw Callback function to draw a specific slice.
   */
  private nineSlices(box: UiBox, width: number, height: number, draw: (b: UiBox, uv: Uv) => void): void {
    const s = this.slice;
    // Too small for its corners: they shrink together.
    const k = Math.min(this.sliceScale, box.width / Math.max(1, s.left + s.right), box.height / Math.max(1, s.top + s.bottom));
    const xs = [0, s.left * k, box.width - s.right * k, box.width], ys = [0, s.top * k, box.height - s.bottom * k, box.height];
    const us = [0, s.left / width, 1 - s.right / width, 1], vs = [0, s.top / height, 1 - s.bottom / height, 1];
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        draw({ x: xs[i], y: ys[j], width: xs[i + 1] - xs[i], height: ys[j + 1] - ys[j] }, [us[i], vs[j], us[i + 1], vs[j + 1]]);
      }
    }
  }

  /**
   * Loads the texture resource asynchronously using the provided WebGL context.
   * If the texture is already loaded or loading, this function returns immediately.
   * @param {WebGL2RenderingContext} gl The WebGL context.
   */
  private load(gl: WebGL2RenderingContext): void {
    if (this._uri === this.texture || this._loading) return;
    const uri = this.texture;
    if (!uri) {
      this._handle?.release();
      this._handle = null;
      this._uri = '';
      return;
    }
    this._loading = true;
    Resources.for(gl).textures.acquire(uri).then(
      (handle) => {
        this._loading = false;
        // It changed meanwhile: the next frame asks for the new one.
        if (this.texture !== uri) return handle.release();
        this._handle?.release();
        this._handle = handle;
        this._uri = uri;
      },
      (error) => {
        this._loading = false;
        this._uri = uri;
        console.error(`UiImage: cannot load ${uri}`, error);
      },
    );
  }
}