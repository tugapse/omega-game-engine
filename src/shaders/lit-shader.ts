import { REFLECTION_UNITS } from '../reflections/reflection-units';
import { Resources } from "../core/resources/resources";
import { BuiltinTextures } from "../core/resources/builtin-textures";
import { FallbackTexture, FallbackTextures } from "../core/render/fallback-textures";
import { Camera } from "../entities/camera";
import { ShaderUniformsEnum } from "../enums/shader-uniforms.enum";
import { JsonSerializedData } from "../interfaces";
import { LitMaterial } from "../materials/lit-material";
import { Texture } from "../textures/texture";
import { Shader } from "./shader";
import { ShaderSources } from "./shader-sources";

/**
 * @typedef {'mainTex' | 'normalTex' | 'specularTex' | 'roughnessTex' | 'aoTex' | 'emissiveTex'} LitMapKey
 * @description A map key identifying which texture slot in the LitMaterial corresponds to this map.
 */
type LitMapKey = 'mainTex' | 'normalTex' | 'specularTex' | 'roughnessTex' | 'aoTex' | 'emissiveTex';

/**
 * @interface LitMap
 * @description Defines the binding configuration for a specific texture map used in the LitShader.
 */
interface LitMap {
  /** The key identifying the map within the LitMaterial. */
  key: LitMapKey;
  /** The uniform name used in the shader to access this texture. */
  uniform: string;
  /** The texture unit index this map is bound to. */
  unit: number;
  /** The built-in texture to use if no material texture is available. */
  builtin: string;
  /** The fallback identifier used when no texture is available. */
  fallback: FallbackTexture;
}

// Unit 2 is the shadow atlas.
/**
 * @constant LIT_MAPS
 * @description A static array defining all the texture maps required by the LitShader, their corresponding uniforms,
 * texture units, and default fallback textures.
 */
const LIT_MAPS: readonly LitMap[] = [
  { key: 'mainTex', uniform: ShaderUniformsEnum.U_MAIN_TEX, unit: 0, builtin: BuiltinTextures.white, fallback: 'white' },
  { key: 'normalTex', uniform: ShaderUniformsEnum.U_NORMAL_TEX, unit: 1, builtin: BuiltinTextures.normal, fallback: 'normal' },
  { key: 'specularTex', uniform: 'u_specularMap', unit: 3, builtin: BuiltinTextures.white, fallback: 'white' },
  { key: 'roughnessTex', uniform: 'u_roughnessMap', unit: 4, builtin: BuiltinTextures.white, fallback: 'white' },
  { key: 'aoTex', uniform: 'u_aoMap', unit: 5, builtin: BuiltinTextures.white, fallback: 'white' },
  { key: 'emissiveTex', uniform: 'u_emissiveMap', unit: 6, builtin: BuiltinTextures.black, fallback: 'black' },
];

/**
 * @class LitShader
 * @description Implements the shader logic for materials that utilize standard physically-based rendering (PBR) lighting models,
 * incorporating maps for color, normal, specular, roughness, ambient occlusion, and emission.
 * It inherits from Shader and manages the binding and loading of PBR texture maps.
 */
export class LitShader extends Shader {

  /** @protected @type {string} */
  protected override _className = "LitShader"

  /**
   * @private
   * @type {Set<LitMap>}
   * @description Tracks the map configurations for which a default built-in texture has been requested but not yet loaded.
   */
  private readonly askedDefaults = new Set<LitMap>();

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

    this.bindMaps();
    
    super.loadDataIntoShader();
    this.setVec4(ShaderUniformsEnum.U_MAT_COLOR, this.material.color.toVec4());
    this.setVec2(ShaderUniformsEnum.U_UV_SCALE, this.material.uvScale.vector);
    this.setVec2(ShaderUniformsEnum.U_UV_OFFSET, this.material.uvOffset.vector);

    this.setFloat(ShaderUniformsEnum.U_SPECULAR_STRENGTH, this.material.specularStrength);
    this.setFloat(ShaderUniformsEnum.U_ROUGHNESS, Math.max(this.material.roughness, 0.01));
    this.setFloat(ShaderUniformsEnum.U_NORMAL_MAP_STRENGTH, this.material.normalMapStrength);

    this.setFloat('u_reflection', this.material.reflection);
    this.setFloat('u_metallic', this.material.metallic);
    // Always: cubemaps and plain textures must not share a unit, used or not.
    this.setInt('u_skyMap', REFLECTION_UNITS.sky);
    this.setInt('u_probeMap', REFLECTION_UNITS.probe);

    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);
  }

  /**
   * Binds the material's maps for this draw. All of it happens before the draw:
   * a map still loading is drawn with its one-texel stand-in until it is ready.
   * @protected
   */
  protected bindMaps(): void {
    const gl = this.gl, state = this.programState;
    for (const map of LIT_MAPS) {
      const texture = this.mapTexture(map);
      const location = state.uniform(map.uniform);
      if (location === null) continue;
      gl.activeTexture(gl.TEXTURE0 + map.unit);
      if (texture?.glTexture) gl.bindTexture(gl.TEXTURE_2D, texture.glTexture);
      else if (texture) texture.bind();
      else gl.bindTexture(gl.TEXTURE_2D, FallbackTextures.get(gl, map.fallback));
      this.setInt(map.uniform, map.unit);
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * The texture a map is drawn with, or null while there is none ready (it starts to load).
   * @private
   * @param {LitMap} map The map configuration to check.
   * @returns {Texture | null} The loaded texture, or null if loading is in progress or texture is missing.
   */
  private mapTexture(map: LitMap): Texture | null {
    const texture = this.material[map.key];
    if (!texture) {
      this.askDefault(map);
      return null;
    }
    if (texture.isImageLoaded) return texture;
    texture.setGL(this.gl);
    void texture.load();
    return null;
  }

  /**
   * Gives an empty map its built-in texture, once it is there, so the material can show and save it.
   * @private
   * @param {LitMap} map The map configuration to request a default for.
   */
  private askDefault(map: LitMap): void {
    if (this.askedDefaults.has(map)) return;
    this.askedDefaults.add(map);
    void Promise.resolve(Resources.for(this.gl).getTexture(map.builtin)).then((texture) => {
      this.material[map.key] ??= texture;
    }, () => undefined);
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
    // The material saves its own extra maps.
    return {
      ...super.toJsonObject(),
      mainTex: this.material.mainTex?.toJsonObject(),
      normalTex: this.material.normalTex?.toJsonObject(),
    }
  }

  /**
   * @static
   * @property EXTRA_MAP_DEFAULTS
   * @description The built-in textures bound in empty extra map slots (the same as `LitMaterial.EXTRA_MAP_DEFAULTS`).
   * @type {Record<ExtraMap, string>}
   */
  // A getter: read when the class is made, LitMaterial may not be loaded yet (bundles order modules their own way).
  static get EXTRA_MAP_DEFAULTS(): Record<ExtraMap, string> {
    return LitMaterial.EXTRA_MAP_DEFAULTS;
  }

  /**
   * @method fromJson
   * @description Deserializes the shader state from a JSON object, loading textures based on their provided URIs.
   * @param {JsonSerializedData} jsonObject The data structure containing serialized shader information.
   * @returns {Promise<void>} A promise that resolves when deserialization is complete.
   */
  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    await super.fromJson(jsonObject);
    if (jsonObject['material']) await this.material.fromJson(jsonObject['material']);
    // Older files have the extra maps beside the material.
    await this.material.extraMapsFromJson(jsonObject);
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
 * @description A type alias for the keys representing extra texture maps.
 */
type ExtraMap = 'specularTex' | 'roughnessTex' | 'aoTex' | 'emissiveTex';