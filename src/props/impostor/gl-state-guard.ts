/**
 * @fileoverview Provides a guard class to manage and restore the WebGL state
 * after operations that modify it, ensuring rendering consistency between frames.
 */
// Work done between frames (a prop has just loaded) must leave the GL state as
// the renderers had it.

/** Remembers the state that drawing into textures changes, to put it back. */
export class GlStateGuard {
  private readonly framebuffer: WebGLFramebuffer | null;
  private readonly program: WebGLProgram | null;
  private readonly viewport: Int32Array;
  private readonly clearColor: Float32Array;
  private readonly depthFunc: number;
  private readonly depthMask: boolean;
  private readonly capabilities: [number, boolean][];

  /**
   * Creates an instance of GlStateGuard, capturing the current WebGL state.
   * @param gl The WebGL2RenderingContext to monitor and restore.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {
    this.framebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    this.program = gl.getParameter(gl.CURRENT_PROGRAM);
    this.viewport = gl.getParameter(gl.VIEWPORT);
    this.clearColor = gl.getParameter(gl.COLOR_CLEAR_VALUE);
    this.depthFunc = gl.getParameter(gl.DEPTH_FUNC);
    this.depthMask = gl.getParameter(gl.DEPTH_WRITEMASK);
    this.capabilities = [gl.BLEND, gl.CULL_FACE, gl.SCISSOR_TEST, gl.DEPTH_TEST].map((c) => [c, gl.isEnabled(c)]);
    for (const [c] of this.capabilities) gl.disable(c);
  }

  /**
   * Restores the WebGL state to the values captured during construction.
   */
  restore(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.useProgram(this.program);
    if (this.viewport) gl.viewport(this.viewport[0], this.viewport[1], this.viewport[2], this.viewport[3]);
    if (this.clearColor) gl.clearColor(this.clearColor[0], this.clearColor[1], this.clearColor[2], this.clearColor[3]);
    gl.depthFunc(this.depthFunc);
    gl.depthMask(this.depthMask);
    for (const [c, on] of this.capabilities) if (on) gl.enable(c); else gl.disable(c);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
}