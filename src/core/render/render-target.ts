/** Colour storage of a render target. `rgba16f` needs EXT_color_buffer_float. */
export type RenderTargetColor = 'rgba8' | 'rgba16f';

export interface RenderTargetOptions {
  /** Colour attachment, or null for a depth-only target (shadow maps). Default `rgba8`. */
  color?: RenderTargetColor | null;
  /**
   * Depth attachment: `texture` when a later pass reads it (e.g. to copy the
   * scene depth to the canvas), `renderbuffer` when only depth testing needs
   * it, or null. Default `texture`.
   */
  depth?: 'texture' | 'renderbuffer' | null;
  /**
   * Samples per pixel, for smooth edges (MSAA); as many as the GPU has at
   * most. What is drawn reaches the textures with `resolve()`. Default 0: drawn straight into them.
   */
  samples?: number;
}

/**
 * An off-screen framebuffer with its attachments: render into it with
 * `bind()`, read its `colorTexture` / `depthTexture` in later passes.
 * Resizing recreates the attachments; nothing is kept between sizes.
 * @class
 */
export class RenderTarget {
  private _framebuffer: WebGLFramebuffer | null = null;
  private _colorTexture: WebGLTexture | null = null;
  private _depthTexture: WebGLTexture | null = null;
  private _depthRenderbuffer: WebGLRenderbuffer | null = null;
  /** With samples: where it is drawn, before the textures get it. */
  private _sampled: { framebuffer: WebGLFramebuffer; buffers: WebGLRenderbuffer[] } | null = null;
  /** The colour alone, for `bindColor`. */
  private _colorOnly: WebGLFramebuffer | null = null;
  private _width = 0;
  private _height = 0;
  readonly color: RenderTargetColor | null;
  readonly depth: 'texture' | 'renderbuffer' | null;
  /** Samples per pixel; 0: it has no more than its pixels. */
  readonly samples: number;

  /**
   * Creates an instance of RenderTarget.
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @param {number} width - The width of the render target.
   * @param {number} height - The height of the render target.
   * @param {RenderTargetOptions} [options={}] - Configuration options for the render target attachments.
   */
  constructor(
    private readonly gl: WebGL2RenderingContext,
    width: number,
    height: number,
    options: RenderTargetOptions = {},
  ) {
    this.color = options.color === undefined ? 'rgba8' : options.color;
    this.depth = options.depth === undefined ? 'texture' : options.depth;
    if (this.color === 'rgba16f' && !RenderTarget.supportsFloatColor(gl)) {
      throw new Error('RenderTarget: rgba16f needs EXT_color_buffer_float.');
    }
    this.samples = RenderTarget.samplesFor(gl, this.color, options.samples ?? 0);
    this.resize(width, height);
  }

  /**
   * True when float colour attachments (HDR) can be rendered to.
   * @static
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @returns {boolean} True if EXT_color_buffer_float extension is supported.
   */
  static supportsFloatColor(gl: WebGL2RenderingContext): boolean {
    return !!gl.getExtension('EXT_color_buffer_float');
  }

  /** How many of the samples asked for the GPU can give a colour: 0 when it is not worth it. */
  static samplesFor(gl: WebGL2RenderingContext, color: RenderTargetColor | null, asked: number): number {
    if (asked < 2 || !color) return 0;
    const most = (gl.getInternalformatParameter(gl.RENDERBUFFER, color === 'rgba16f' ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES) as Int32Array | null)?.[0] ?? 0;
    return most < 2 ? 0 : Math.min(asked, most);
  }

  /**
   * Gets the width of the render target.
   * @returns {number} The width.
   */
  get width(): number {
    return this._width;
  }
  /**
   * Gets the height of the render target.
   * @returns {number} The height.
   */
  get height(): number {
    return this._height;
  }
  /**
   * Gets the underlying framebuffer object, the one with the textures.
   * @returns {WebGLFramebuffer | null} The framebuffer, or null if not initialized.
   */
  get framebuffer(): WebGLFramebuffer | null {
    return this._framebuffer;
  }
  /**
   * Gets the color texture attached to the render target.
   * @returns {WebGLTexture | null} The color texture, or null if no color attachment is configured.
   */
  get colorTexture(): WebGLTexture | null {
    return this._colorTexture;
  }
  /**
   * Gets the depth texture attached to the render target.
   * @returns {WebGLTexture | null} The depth texture, or null if no depth texture is configured.
   */
  get depthTexture(): WebGLTexture | null {
    return this._depthTexture;
  }

  /**
   * Recreates the attachments at a new size (no-op when the size is the same).
   * @param {number} width - The new width.
   * @param {number} height - The new height.
   */
  resize(width: number, height: number): void {
    width = Math.max(1, Math.floor(width));
    height = Math.max(1, Math.floor(height));
    if (this._framebuffer && width === this._width && height === this._height) return;

    this.dispose();
    const gl = this.gl;
    this._width = width;
    this._height = height;
    this._framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this._framebuffer);

    if (this.color) {
      const internal = this.color === 'rgba16f' ? gl.RGBA16F : gl.RGBA8;
      const type = this.color === 'rgba16f' ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
      this._colorTexture = this.createTexture(internal, gl.RGBA, type, gl.LINEAR);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this._colorTexture, 0);
    } else {
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
    }

    if (this.depth === 'texture') {
      this._depthTexture = this.createTexture(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this._depthTexture, 0);
    } else if (this.depth === 'renderbuffer') {
      this._depthRenderbuffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this._depthRenderbuffer);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this._depthRenderbuffer);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    }

    let status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (this.samples && status === gl.FRAMEBUFFER_COMPLETE) status = this.createSampled();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(`RenderTarget: framebuffer incomplete (0x${status.toString(16)}).`);
    }
  }

  /**
   * Binds the target for drawing and sets the viewport to its size.
   */
  bind(): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this._sampled?.framebuffer ?? this._framebuffer);
    this.gl.viewport(0, 0, this._width, this._height);
  }

  /** Binds only its colour for drawing, so that its depth texture can be read meanwhile. */
  bindColor(): void {
    // With samples, what is drawn into is not the texture.
    if (this._sampled) return this.bind();
    const gl = this.gl;
    if (this._colorOnly) gl.bindFramebuffer(gl.FRAMEBUFFER, this._colorOnly);
    else {
      this._colorOnly = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this._colorOnly);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this._colorTexture, 0);
    }
    gl.viewport(0, 0, this._width, this._height);
  }

  /**
   * Puts what was drawn into the textures, when it has samples. Bind a target again after it.
   * @param color False for its depth alone.
   */
  resolve(color = true): void {
    if (!this._sampled) return;
    const gl = this.gl, w = this._width, h = this._height;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this._sampled.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this._framebuffer);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, (color ? gl.COLOR_BUFFER_BIT : 0) | (this.depth ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST);
  }

  /**
   * Clears the bound target's colour (when given) and depth.
   * @param {ArrayLike<number>} [color] - An array containing [r, g, b, a] values for color clearing.
   */
  clear(color?: ArrayLike<number>): void {
    const gl = this.gl;
    let mask = 0;
    if (this.color && color) {
      gl.clearColor(color[0], color[1], color[2], color[3]);
      mask |= gl.COLOR_BUFFER_BIT;
    }
    if (this.depth) {
      gl.depthMask(true);
      mask |= gl.DEPTH_BUFFER_BIT;
    }
    if (mask) gl.clear(mask);
  }

  /**
   * Releases all associated WebGL resources (framebuffer, textures, renderbuffers).
   */
  dispose(): void {
    const gl = this.gl;
    if (this._framebuffer) gl.deleteFramebuffer(this._framebuffer);
    if (this._colorOnly) gl.deleteFramebuffer(this._colorOnly);
    if (this._colorTexture) gl.deleteTexture(this._colorTexture);
    if (this._depthTexture) gl.deleteTexture(this._depthTexture);
    if (this._depthRenderbuffer) gl.deleteRenderbuffer(this._depthRenderbuffer);
    if (this._sampled) {
      gl.deleteFramebuffer(this._sampled.framebuffer);
      for (const buffer of this._sampled.buffers) gl.deleteRenderbuffer(buffer);
    }
    this._sampled = null;
    this._framebuffer = this._colorOnly = this._colorTexture = this._depthTexture = this._depthRenderbuffer = null;
  }

  /** The framebuffer with several samples per pixel, left bound; returns its status. */
  private createSampled(): number {
    const gl = this.gl, framebuffer = gl.createFramebuffer()!, buffers: WebGLRenderbuffer[] = [];
    const attach = (format: number, attachment: number) => {
      const buffer = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, format, this._width, this._height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer);
      buffers.push(buffer);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    attach(this.color === 'rgba16f' ? gl.RGBA16F : gl.RGBA8, gl.COLOR_ATTACHMENT0);
    if (this.depth) attach(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    this._sampled = { framebuffer, buffers };
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  }

  /**
   * Creates a WebGLTexture object and configures its parameters.
   * @private
   * @param {number} internal - The internal format of the texture.
   * @param {number} format - The format of the texture.
   * @param {number} type - The data type of the texture.
   * @param {number} filter - The filtering mode (e.g., LINEAR, NEAREST).
   * @returns {WebGLTexture} The created and configured texture.
   */
  private createTexture(internal: number, format: number, type: number, filter: number): WebGLTexture {
    const gl = this.gl;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, this._width, this._height, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return texture;
  }
}