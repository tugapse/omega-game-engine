import { EMBEDDED_SHADERS } from '../../shaders/embedded-shaders';
import { withIncludes } from '../../shaders/shader-includes';
import { ShaderSources } from '../../shaders/shader-sources';

/**
 * A full-screen triangle program built synchronously from the embedded
 * shaders (vertex: ShaderSources.vertex.fullscreen). Used by passes that read
 * a texture and write every pixel: copies, tone mapping, post effects.
 * @class
 */
export class FullscreenProgram {
  readonly program: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly locations = new Map<string, WebGLUniformLocation | null>();

  /**
   * Creates an instance of FullscreenProgram.
   * @param gl The WebGL2RenderingContext to use for program creation.
   * @param fragUri The URI key for the fragment shader source.
   * @param vertUri The same for the vertex shader; the full-screen triangle's by default.
   * @throws {Error} If the required vertex or fragment shader sources are not embedded.
   */
  constructor(private readonly gl: WebGL2RenderingContext, fragUri: string, vertUri: string = ShaderSources.vertex.fullscreen) {
    const vertexSource = EMBEDDED_SHADERS[vertUri];
    const fragmentSource = EMBEDDED_SHADERS[fragUri];
    if (!vertexSource || !fragmentSource) {
      throw new Error(`FullscreenProgram: shader not embedded: ${fragmentSource ? vertUri : fragUri}`);
    }
    this.program = FullscreenProgram.link(gl, vertexSource, withIncludes(fragmentSource));
    // WebGL2 needs a bound VAO to draw, even with no attributes.
    this.vao = gl.createVertexArray()!;
  }

  /**
   * Activates this program for rendering.
   */
  use(): void {
    this.gl.useProgram(this.program);
  }

  /**
   * Retrieves the uniform location for a given name, caching the result.
   * @param name The name of the uniform.
   * @returns {WebGLUniformLocation | null} The uniform location, or null if not found.
   */
  uniform(name: string): WebGLUniformLocation | null {
    if (!this.locations.has(name)) {
      this.locations.set(name, this.gl.getUniformLocation(this.program, name));
    }
    return this.locations.get(name)!;
  }

  /**
   * Binds a texture to a specific texture unit and sets the corresponding sampler uniform.
   * @param name The name of the sampler uniform in the shader.
   * @param texture The WebGLTexture to bind, or null if no texture is needed.
   * @param unit The texture unit index (e.g., 0 for TEXTURE0).
   * @param target The kind of texture; a 2D one by default.
   */
  bindTexture(name: string, texture: WebGLTexture | null, unit: number, target: number = this.gl.TEXTURE_2D): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, texture);
    gl.uniform1i(this.uniform(name), unit);
  }

  /**
   * Draws the full-screen triangle using the bound VAO.
   */
  draw(): void {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
    this.gl.bindVertexArray(null);
  }

  /**
   * Releases all associated WebGL resources (program and VAO).
   */
  dispose(): void {
    this.gl.deleteProgram(this.program);
    this.gl.deleteVertexArray(this.vao);
  }

  /**
   * Statically links the vertex and fragment shaders into a complete WebGLProgram.
   * @param gl The WebGL2RenderingContext.
   * @param vs The source code for the vertex shader.
   * @param fs The source code for the fragment shader.
   * @returns {WebGLProgram} The linked WebGL program.
   * @throws {Error} If shader compilation or program linking fails.
   */
  static link(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(`FullscreenProgram: compile failed: ${log}`);
      }
      return shader;
    };
    const program = gl.createProgram()!;
    const v = compile(gl.VERTEX_SHADER, vs);
    const f = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`FullscreenProgram: link failed: ${gl.getProgramInfoLog(program)}`);
    }
    return program;
  }
}