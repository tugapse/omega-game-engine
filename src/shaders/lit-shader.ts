import { Resources } from "../core/resources/resources";
import { BuiltinTextures } from "../core/resources/builtin-textures";
import { Camera } from "../entities/camera";
import { ShaderUniformsEnum } from "../enums/shader-uniforms.enum";
import { JsonSerializedData } from "../interfaces";
import { LitMaterial } from "../materials/lit-material";
import { Texture } from "../textures/texture";
import { Shader } from "./shader";
import { ShaderSources } from "./shader-sources";

/**
 * @class LitShader
 * @description Implements the shader logic for materials that utilize standard physically-based rendering (PBR) lighting models,
 * incorporating maps for color, normal, specular, roughness, ambient occlusion, and emission.
 */
export class LitShader extends Shader {

  protected override _className = "LitShader"

  protected _emissiveMapUniformLocation: WebGLUniformLocation | null = null;
  protected _tangentAttributeLocation: GLint = -1;
  protected _bitangentAttributeLocation: GLint = -1;

  // Add this property to cache our generated 1x1 textures
  private _defaultTextures: { [key: string]: WebGLTexture } = {};

  /**
   * @static
   * @method instanciate
   * @description Factory method to create a new instance of LitShader.
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   * @param {LitMaterial} material The material associated with this shader.
   * @returns {LitShader} A new instance of LitShader.
   */
  public static override instanciate(gl: WebGL2RenderingContext, material: LitMaterial): LitShader {
    return new LitShader(gl, material);
  }

  /**
   * @constructor
   * @description Initializes the LitShader, setting up the shader program with default vertex and fragment sources.
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   * @param {LitMaterial} material The material instance to be used by this shader.
   */
  constructor(override gl: WebGL2RenderingContext, override material: LitMaterial) {
    super(
      gl,
      material,
      ShaderSources.frag.default_lit,
      ShaderSources.vertex.default
    );
  }

  /**
   * @method loadDataIntoShader
   * @description Loads all necessary material properties (color, UV scale/offset, texture uniforms, camera position)
   * from the associated LitMaterial into the shader uniforms.
   */
  public override loadDataIntoShader(): void {
    if (!this.material) return;

    this.checkAndLoadTextures();
    
    super.loadDataIntoShader();
    this.setVec4(ShaderUniformsEnum.U_MAT_COLOR, this.material.color.toVec4());
    this.setVec2(ShaderUniformsEnum.U_UV_SCALE, this.material.uvScale.vector);
    this.setVec2(ShaderUniformsEnum.U_UV_OFFSET, this.material.uvOffset.vector);

    this.setFloat(ShaderUniformsEnum.U_SPECULAR_STRENGTH, this.material.specularStrength);
    this.setFloat(ShaderUniformsEnum.U_ROUGHNESS, Math.max(this.material.roughness, 0.01));
    this.setFloat(ShaderUniformsEnum.U_NORMAL_MAP_STRENGTH, this.material.normalMapStrength);

    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);
  }

  /**
   * @method checkAndLoadTextures
   * @description Asynchronously checks if required textures are loaded. If not, it attempts to load them
   * or falls back to predefined built-in textures, binding them to the correct texture units.
   * @returns {Promise<void>} A promise that resolves when all texture bindings are complete.
   */
  protected async checkAndLoadTextures(): Promise<void> {
    /**
     * @private
     * @param {Texture | undefined | null} tex The texture instance to bind.
     * @param {string | ShaderUniformsEnum} uniformName The name of the uniform in the shader.
     * @param {number} unit The texture unit index (e.g., 0, 1, 2...).
     * @param {(gl: WebGL2RenderingContext) => Promise<Texture> | Texture} defaultGetter A function to retrieve a default texture.
     * @returns {Promise<Texture>} The active texture instance.
     */
    const bindMap = async (
      tex: Texture | undefined | null,
      uniformName: string | ShaderUniformsEnum,
      unit: number,
      defaultGetter: (gl: WebGL2RenderingContext) => Promise<Texture> | Texture
    ) => {
      let activeTex = tex;

      if (!activeTex || !activeTex.isImageLoaded) {
        if (activeTex && !activeTex.isImageLoaded) {
          activeTex.setGL(this.gl);
          activeTex.load(); // Start loading, but use fallback for this frame
        }
        activeTex = await defaultGetter(this.gl);
      }

      // Explicitly secure the WebGL state to prevent texture unit collisions
      if (this._shaderProgram && activeTex) {
        const location = this.gl.getUniformLocation(this._shaderProgram, uniformName as string);
        if (location !== null) {
          this.gl.activeTexture(this.gl.TEXTURE0 + unit);
          
          if ((activeTex as any).glTexture) {
            this.gl.bindTexture(this.gl.TEXTURE_2D, (activeTex as any).glTexture);
          } else {
            activeTex.bind(); 
          }
          
          this.gl.uniform1i(location, unit);
        }
      }
      return activeTex;
    };
    
    this.material.mainTex = await bindMap(this.material.mainTex, ShaderUniformsEnum.U_MAIN_TEX, 0, (gl: WebGL2RenderingContext) => Resources.for(gl).getTexture(BuiltinTextures.white));
    this.material.normalTex = await bindMap(this.material.normalTex, ShaderUniformsEnum.U_NORMAL_TEX, 1, (gl: WebGL2RenderingContext) => Resources.for(gl).getTexture(BuiltinTextures.normal));
    this.material.specularTex = await bindMap(this.material.specularTex, "u_specularMap", 3, (gl: WebGL2RenderingContext) => Resources.for(gl).getTexture(BuiltinTextures.white));
    this.material.roughnessTex = await bindMap(this.material.roughnessTex, "u_roughnessMap", 4, (gl: WebGL2RenderingContext) => Resources.for(gl).getTexture(BuiltinTextures.white));
    this.material.aoTex = await bindMap(this.material.aoTex, "u_aoMap", 5, (gl: WebGL2RenderingContext) => Resources.for(gl).getTexture(BuiltinTextures.white));
    this.material.emissiveTex = await bindMap(this.material.emissiveTex, "u_emissiveMap", 6, (gl: WebGL2RenderingContext) => Resources.for(gl).getTexture(BuiltinTextures.black));
  }

  /**
   * @method release
   * @description Releases resources associated with the shader, specifically unbinding all associated textures.
   */
  override release(): void {
    super.release();
    if (this.material.mainTex) this.material.mainTex.unBind();
    if (this.material.normalTex) this.material.normalTex.unBind();
    if (this.material.specularTex) this.material.specularTex.unBind();
    if (this.material.roughnessTex) this.material.roughnessTex.unBind();
    if (this.material.aoTex) this.material.aoTex.unBind();
    if (this.material.emissiveTex) this.material.emissiveTex.unBind();
  }

  /**
   * @method toJsonObject
   * @description Serializes the shader's state into a JSON object, including references to all loaded textures.
   * @returns {JsonSerializedData} The serialized data structure.
   */
  override toJsonObject(): JsonSerializedData {
    // The extra maps are saved only when set: the built-in white/black that
    // bind() puts in empty slots is not part of the material.
    const map = (key: ExtraMap) => {
      const tex = this.material[key];
      return tex && tex.textureUri !== LitShader.EXTRA_MAP_DEFAULTS[key] ? tex.toJsonObject() : undefined;
    };
    return {
      ...super.toJsonObject(),
      mainTex: this.material.mainTex?.toJsonObject(),
      normalTex: this.material.normalTex?.toJsonObject(),
      specularTex: map('specularTex'),
      roughnessTex: map('roughnessTex'),
      aoTex: map('aoTex'),
      emissiveTex: map('emissiveTex'),
    }
  }

  /**
   * @static
   * @property EXTRA_MAP_DEFAULTS
   * @description Defines the default texture URIs used when an extra map slot is not explicitly set on the material.
   */
  static readonly EXTRA_MAP_DEFAULTS: Record<ExtraMap, string> = {
    specularTex: BuiltinTextures.white,
    roughnessTex: BuiltinTextures.white,
    aoTex: BuiltinTextures.white,
    emissiveTex: BuiltinTextures.black,
  };

  /**
   * @method fromJson
   * @description Deserializes the shader state from a JSON object, loading textures based on their provided URIs.
   * @param {JsonSerializedData} jsonObject The data structure containing serialized shader information.
   * @returns {Promise<void>} A promise that resolves when deserialization is complete.
   */
  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    await super.fromJson(jsonObject);
    this.material.fromJson(jsonObject['material']);
    // The material reads only its main and normal maps; the shader saved the others.
    for (const key of Object.keys(LitShader.EXTRA_MAP_DEFAULTS) as ExtraMap[]) {
      const json = jsonObject[key];
      if (!json?.url || json.url === LitShader.EXTRA_MAP_DEFAULTS[key]) continue;
      const tex = await Resources.for().getTexture(json.url);
      tex.fromJson(json);
      this.material[key] = tex;
    }
  }

  /**
   * @method destroy
   * @description Destroys the shader and releases all associated texture resources.
   */
  public override destroy(): void {
    super.destroy();
    if (this.material.mainTex) this.material.mainTex.destroy();
    if (this.material.normalTex) this.material.normalTex.destroy(); 
    if (this.material.specularTex) this.material.specularTex.destroy();
    if (this.material.roughnessTex) this.material.roughnessTex.destroy();
    if (this.material.aoTex) this.material.aoTex.destroy();
    if (this.material.emissiveTex) this.material.emissiveTex.destroy();
  }
}

/**
 * @typedef {('specularTex' | 'roughnessTex' | 'aoTex' | 'emissiveTex')} ExtraMap
 */
type ExtraMap = 'specularTex' | 'roughnessTex' | 'aoTex' | 'emissiveTex';