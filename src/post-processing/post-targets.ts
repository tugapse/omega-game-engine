import { RenderTarget, RenderTargetColor } from '../core/render/render-target';

/** The pictures one view needs for its effects, kept from frame to frame. */
export class PostTargets {
  private smaller: RenderTarget[] = [];
  private encoded: RenderTarget | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** `count` pictures, the first with this size and each half of the one before. */
  pyramid(width: number, height: number, count: number, color: RenderTargetColor): RenderTarget[] {
    if (this.smaller[0] && this.smaller[0].color !== color) this.drop();
    for (const extra of this.smaller.splice(count)) extra.dispose();
    for (let i = 0; i < count; i++) {
      const w = width / 2 ** i, h = height / 2 ** i;
      (this.smaller[i] ??= new RenderTarget(this.gl, w, h, { color, depth: null })).resize(w, h);
    }
    return this.smaller;
  }

  /** The finished picture, before its edges are smoothed. */
  finished(width: number, height: number): RenderTarget {
    this.encoded ??= new RenderTarget(this.gl, width, height, { color: 'rgba8', depth: null });
    this.encoded.resize(width, height);
    return this.encoded;
  }

  dispose(): void {
    this.drop();
    this.encoded?.dispose();
    this.encoded = null;
  }

  private drop(): void {
    for (const target of this.smaller) target.dispose();
    this.smaller = [];
  }
}
