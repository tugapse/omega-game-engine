import { CanvasViewport } from '../canvas-viewport';

/** Draws into a texture, with a depth buffer of its own: picking, previews. */
export class OffscreenPass {
  private frame: WebGLFramebuffer | null = null;
  private depth: WebGLRenderbuffer | null = null;
  private size: [number, number] = [0, 0];

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * From now on, until `end`, everything is drawn into a texture, cleared first.
   * @param texture The texture, of that size already.
   * @param clear Its colour before anything is drawn.
   */
  begin(texture: WebGLTexture, width: number, height: number, clear: readonly [number, number, number, number] = [0, 0, 0, 0]): void {
    const gl = this.gl;
    this.frame ??= gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    this.fitDepth(width, height);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) console.error('Framebuffer not complete!', status);
    gl.viewport(0, 0, width, height);
    gl.clearColor(...clear);
    // A renderer drawn before may have left it off, and then nothing is cleared.
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  /** Back to the canvas. */
  end(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, CanvasViewport.rendererWidth, CanvasViewport.rendererHeight);
  }

  destroy(): void {
    if (this.frame) this.gl.deleteFramebuffer(this.frame);
    if (this.depth) this.gl.deleteRenderbuffer(this.depth);
    this.frame = this.depth = null;
    this.size = [0, 0];
  }

  private fitDepth(width: number, height: number): void {
    if (this.depth && this.size[0] === width && this.size[1] === height) return;
    const gl = this.gl;
    this.depth ??= gl.createRenderbuffer();
    this.size = [width, height];
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
  }
}
