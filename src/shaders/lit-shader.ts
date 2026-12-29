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

type LitMapKey = 'mainTex' | 'normalTex' | 'specularTex' | 'roughnessTex' | 'aoTex' | 'emissiveTex';

/** A map of the lit material: where it is bound and what stands in for it. */
interface LitMap {
  key: LitMapKey;
  uniform: string;
  unit: number;
  builtin: string;
  fallback: FallbackTexture;
}

// Unit 2 is the shadow atlas.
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
 */
export class LitShader extends Shader {

  protected override _className = "LitShader"

  /** The empty maps whose built-in texture was already asked for. */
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

  protected override get isBuiltIn(): boolean {
    return this.constructor === LitShader && this.fragUri === ShaderSources.frag.default_lit && this.vertexUri === ShaderSources.vertex.default;
  }

  /** While its material reflects. */
  public override get reflectsSky(): boolean {
    return this.material?.reflection > 0;
  }

  /** Its own fragment stage can; shaders made from it with another one (water, graphs, sprites) cannot. */
  public override get cutsAlpha(): boolean {
    return this.fragUri === ShaderSources.frag.default_lit;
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
    this.setInt('u_metallicRoughnessPacked', this.hasPackedMetallicRoughness() ? 1 : 0);
    // Always: cubemaps and plain textures must not share a unit, used or not.
    this.setInt('u_skyMap', REFLECTION_UNITS.sky);
    this.setInt('u_probeMap', REFLECTION_UNITS.probe);

    this.setVec3(ShaderUniformsEnum.U_CAMERA_POSITION, Camera.mainCamera.transform.worldPosition);
  }

  /**
   * Binds the material's maps for this draw. All of it happens before the draw:
   * a map still loading is drawn with its one-texel stand-in until it is ready.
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

  /** Whether the material supplies a glTF-packed metallic-roughness texture (G=roughness, B=metallic). */
  private hasPackedMetallicRoughness(): boolean {
    const tex = this.material.metallicRoughnessTex;
    return !!tex && tex.textureUri !== BuiltinTextures.white;
  }

  /** The texture a map is drawn with, or null while there is none ready (it starts to load). */
  private mapTexture(map: LitMap): Texture | null {
    const texture =
      map.key === 'roughnessTex' && this.hasPackedMetallicRoughness()
        ? this.material.metallicRoughnessTex
        : this.material[map.key];
    if (!texture) {
      this.askDefault(map);
      return null;
    }
    if (texture.isImageLoaded) return texture;
    texture.setGL(this.gl);
    void texture.load();
    return null;
  }

  /** Gives an empty map its built-in texture, once it is there, so the material can show and save it. */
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
    if (this.material.metallicRoughnessTex) this.material.metallicRoughnessTex.unBind();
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
 */
type ExtraMap = 'specularTex' | 'roughnessTex' | 'aoTex' | 'emissiveTex';