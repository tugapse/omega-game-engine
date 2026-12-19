// A copy of what a view has drawn so far. A target's textures cannot be read
// while it is being drawn into, so transparent surfaces that look at what is
// behind them (water) read this copy instead. It is made only in views that
// draw one of them (`RendererBehaviour.readsScene`).
import { RenderTarget } from './render-target';

/** Texture units the copy is bound to while transparent meshes are drawn. */
export const SCENE_COPY_UNITS = { color: 12, depth: 13 } as const;

/** One view's copy of its colour and depth. */
export class SceneCopy {
  private target: RenderTarget | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Copies `source`, binds the copy to SCENE_COPY_UNITS and leaves `source`
   * bound for drawing again.
   * @param source The view's target, with a depth texture.
   */
  capture(source: RenderTarget): void {
    const gl = this.gl;
    const copy = this.targetLike(source);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy.framebuffer);
    gl.blitFramebuffer(
      0, 0, source.width, source.height,
      0, 0, copy.width, copy.height,
      gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST,
    );
    source.bind();
    gl.activeTexture(gl.TEXTURE0 + SCENE_COPY_UNITS.color);
    gl.bindTexture(gl.TEXTURE_2D, copy.colorTexture);
    gl.activeTexture(gl.TEXTURE0 + SCENE_COPY_UNITS.depth);
    gl.bindTexture(gl.TEXTURE_2D, copy.depthTexture);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Frees the copy's textures. */
  dispose(): void {
    this.target?.dispose();
    this.target = null;
  }

  private targetLike(source: RenderTarget): RenderTarget {
    if (this.target && this.target.color !== source.color) this.dispose();
    this.target ??= new RenderTarget(this.gl, source.width, source.height, { color: source.color, depth: 'texture' });
    this.target.resize(source.width, source.height);
    return this.target;
  }
}
