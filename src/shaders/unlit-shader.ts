import { ShaderUniformsEnum } from "../enums/shader-uniforms.enum";
import { UnlitMaterial } from "../materials/unlit-material";
import { Shader } from "./shader";
import { ShaderSources } from "./shader-sources";

/**
 * Represents a shader specifically designed for rendering objects with an unlit material. It handles uniforms for color, texture, and UV transformations.
 * @augments {Shader}
 */
export class UnlitShader extends Shader {

  protected override _className = "UnlitShader"

  /**
   * Creates a new instance of UnlitShader.
   *
   * @override
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @param {UnlitMaterial} material - The unlit material associated with this shader.
   * @returns {UnlitShader} - A new UnlitShader instance.
   */
  public static override instanciate(gl: WebGL2RenderingContext, material: UnlitMaterial): UnlitShader {
    return new UnlitShader(gl, material);
  }

  /**
   * Creates an instance of UnlitShader.
   * @param {WebGL2RenderingContext} gl - The WebGL2 rendering context.
   * @param {UnlitMaterial} material - The unlit material.
   */
  constructor(override gl: WebGL2RenderingContext, override material: UnlitMaterial) {
    super(gl, material, ShaderSources.frag.default_unlit, ShaderSources.vertex.default);
  }

  /**
   * Loads the unlit material's properties into the shader's uniforms: the
   * colour, the UV scale and offset, and the main texture. It runs while the
   * renderer draws, so it sets everything before returning: a texture still
   * loading is drawn white (with the colour) until it is ready.
   * @override
   * @returns {void}
   */
  public override loadDataIntoShader(): void {
    if (!this.material) return;
    super.loadDataIntoShader();
    this.setVec4(ShaderUniformsEnum.U_MAT_COLOR, this.material.color.toVec4());
    this.setVec2(ShaderUniformsEnum.U_UV_SCALE, this.material.uvScale.vector);
    this.setVec2(ShaderUniformsEnum.U_UV_OFFSET, this.material.uvOffset.vector);

    const tex = this.material.mainTex;
    if (tex && !tex.isImageLoaded && !this.loading) {
      this.loading = true;
      tex.setGL(this.gl);
      void tex.load().finally(() => (this.loading = false));
    }
    if (tex?.isImageLoaded) {
      this.setTexture(ShaderUniformsEnum.U_MAIN_TEX, tex, 0);
    } else {
      // Without a texture bound, unit 0 holds whatever was bound last, often a
      // render target being drawn into (a feedback loop: nothing is drawn).
      const location = this.gl.getUniformLocation(this._shaderProgram, ShaderUniformsEnum.U_MAIN_TEX);
      if (location) {
        this.gl.activeTexture(this.gl.TEXTURE0);
        this.gl.bindTexture(this.gl.TEXTURE_2D, UnlitShader.whiteTexture(this.gl));
        this.gl.uniform1i(location, 0);
      }
    }
  }

  /** The main texture is loading (started once, not every frame). */
  private loading = false;

  /**
   * Releases resources associated with this shader, specifically unbinding the main texture.
   */
  override release(): void {
    if(this.material?.mainTex)
      this.material.mainTex.unBind();
  }

  /** A 1 × 1 white texture per context, made at once (the shared built-in one loads asynchronously). */
  private static whiteTexture(gl: WebGL2RenderingContext): WebGLTexture {
    let tex = whites.get(gl);
    if (!tex) {
      tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      whites.set(gl, tex);
    }
    return tex;
  }
}

const whites = new WeakMap<WebGL2RenderingContext, WebGLTexture>();
