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

export class UiImage extends UiElement {
  static override instanciate(): UiImage {
    return new UiImage();
  }

  protected override _className = 'UiImage';
  override blocksPointer = true;

  /** The image: `asset://…`, a URL, or a camera's render texture. */
  texture = '';
  /** Multiplies it. */
  color = new Color(1, 1, 1);
  fit: UiImageFit = 'stretch';
  /** In nine slices: how much of each side of the image keeps its size (px of the image). */
  slice: UiSides = { left: 16, top: 16, right: 16, bottom: 16 };
  /** In nine slices: units per pixel of the image. */
  sliceScale = 1;
  radius = 0;
  fill: UiFill = 'none';
  /** How much of it is seen (0 to 1). */
  amount = 1;

  private _uri = '';
  private _loading = false;
  private _handle: ResourceHandle<Texture> | null = null;

  override get savedFields(): readonly string[] {
    return ['texture', 'color', 'fit', 'slice', 'sliceScale', 'radius', 'fill', 'amount', 'blocksPointer'];
  }

  override fitSize(): UiPoint | null {
    const t = this._handle?.value;
    return t?.width ? { x: t.width, y: t.height } : null;
  }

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

  override destroy(): void {
    this._handle?.release();
    this._handle = null;
    this._uri = '';
    super.destroy();
  }

  /** The part of the box and of the image that `fit` shows. */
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

  /** What is left of a box when only part of it is filled. */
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
