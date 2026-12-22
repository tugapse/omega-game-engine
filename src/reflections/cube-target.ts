// A cubemap that is drawn into, one face and one level at a time.

/** A cubemap texture with its levels, and the framebuffer to draw into them. */
export class CubeTarget {
  readonly texture: WebGLTexture;
  private readonly framebuffer: WebGLFramebuffer;

  /**
   * Creates an instance of CubeTarget.
   * @param gl The WebGL2RenderingContext.
   * @param size Side of a face (texels, a power of two).
   * @param levels How many levels it has, the first included.
   * @param hdr Whether it keeps light above 1 (needs EXT_color_buffer_float).
   */
  constructor(private readonly gl: WebGL2RenderingContext, readonly size: number, readonly levels: number, readonly hdr: boolean) {
    this.texture = gl.createTexture()!;
    this.framebuffer = gl.createFramebuffer()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texture);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, levels, hdr ? gl.RGBA16F : gl.RGBA8, size, size);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
  }

  /**
   * Draws go to this face and level from now on.
   * @param face The face index (0 to 5).
   * @param level The mipmap level to target (defaults to 0).
   */
  bindFace(face: number, level = 0): void {
    const gl = this.gl, side = Math.max(1, this.size >> level);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, this.texture, level);
    gl.viewport(0, 0, side, side);
  }

  /**
   * Copies a drawn picture of the same size into a face.
   * @param face The face index to copy into.
   * @param from An object containing the source framebuffer, width, and height.
   */
  copyFace(face: number, from: { framebuffer: WebGLFramebuffer | null; width: number; height: number }): void {
    const gl = this.gl;
    this.bindFace(face);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.framebuffer);
    gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, this.size, this.size, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }

  /**
   * Makes every other level from the first, averaging.
   */
  average(): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texture);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
  }

  /**
   * Releases the GPU resources associated with this CubeTarget.
   */
  dispose(): void {
    this.gl.deleteFramebuffer(this.framebuffer);
    this.gl.deleteTexture(this.texture);
  }
}