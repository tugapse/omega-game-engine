// Work done between frames (a prop has just loaded) must leave the GL state as
// the renderers had it.

/** Remembers the state that drawing into textures changes, to put it back. */
export class GlStateGuard {
  private readonly framebuffer: WebGLFramebuffer | null;
  private readonly program: WebGLProgram | null;
  private readonly viewport: Int32Array;
  /** Null: what is drawn does not change them. */
  private readonly clearing: { color: Float32Array; depthFunc: number; depthMask: boolean } | null;
  private readonly capabilities: [number, boolean][];

  /**
   * Remembers the state, and turns off what would get in the way (blending, culling, scissors).
   * @param clears Whether the clear colour or how depth is tested and written will change. The browser
   * has to ask the GPU's process for those: say false for what is drawn every frame and leaves them alone.
   */
  constructor(private readonly gl: WebGL2RenderingContext, clears = true) {
    this.framebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    this.program = gl.getParameter(gl.CURRENT_PROGRAM);
    this.viewport = gl.getParameter(gl.VIEWPORT);
    this.clearing = clears ? {
      color: gl.getParameter(gl.COLOR_CLEAR_VALUE), depthFunc: gl.getParameter(gl.DEPTH_FUNC), depthMask: gl.getParameter(gl.DEPTH_WRITEMASK),
    } : null;
    this.capabilities = [gl.BLEND, gl.CULL_FACE, gl.SCISSOR_TEST, gl.DEPTH_TEST].map((c) => [c, gl.isEnabled(c)]);
    for (const [c] of this.capabilities) gl.disable(c);
  }

  /** Puts everything back. */
  restore(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.useProgram(this.program);
    if (this.viewport) gl.viewport(this.viewport[0], this.viewport[1], this.viewport[2], this.viewport[3]);
    if (this.clearing) {
      const { color, depthFunc, depthMask } = this.clearing;
      if (color) gl.clearColor(color[0], color[1], color[2], color[3]);
      gl.depthFunc(depthFunc);
      gl.depthMask(depthMask);
    }
    for (const [c, on] of this.capabilities) if (on) gl.enable(c); else gl.disable(c);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
}
