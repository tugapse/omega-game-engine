import { RenderTarget, RenderTargetColor } from '../core/render/render-target';

/** How far a view's automatic exposure is. */
export class Adaptation {
  /** Which of its two pictures has the last value. */
  latest = 0;
  /** When it was worked out (seconds); null: never, and the next is taken at once. */
  at: number | null = null;
}

/** The pictures one view needs for its effects, kept from frame to frame. */
export class PostTargets {
  private smaller: RenderTarget[] = [];
  private depth: RenderTarget | null = null;
  private readonly named = new Map<string, RenderTarget>();
  /** What the camera's eye is used to, for automatic exposure. */
  readonly adaptation = new Adaptation();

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

  /** A picture an effect keeps under a name of its own, with this size now. */
  picture(name: string, width: number, height: number, color: RenderTargetColor): RenderTarget {
    let target = this.named.get(name);
    if (target?.color !== color) {
      target?.dispose();
      this.named.set(name, (target = new RenderTarget(this.gl, width, height, { color, depth: null })));
    }
    target.resize(width, height);
    return target;
  }

  /** A depth on its own, for a smaller copy of a view's. */
  smallDepth(width: number, height: number): RenderTarget {
    this.depth ??= new RenderTarget(this.gl, width, height, { color: null });
    this.depth.resize(width, height);
    return this.depth;
  }

  dispose(): void {
    this.depth?.dispose();
    this.depth = null;
    this.drop();
    for (const target of this.named.values()) target.dispose();
    this.named.clear();
  }

  private drop(): void {
    for (const target of this.smaller) target.dispose();
    this.smaller = [];
  }
}
