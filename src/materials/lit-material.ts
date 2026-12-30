import { Resources } from '../core/resources/resources';
import { Color } from '../core/color';
import { BuiltinTextures } from '../core/resources/builtin-textures';
import { JsonSerializedData } from "../interfaces/json-serialized-data";
import { Texture } from "../textures/texture";
import { UnlitMaterial } from "./unlit-material";
import { defineInspector } from "../core/inspector/inspector-spec";

/**
 * Represents a material that responds to lighting, including properties for specular highlights and normal mapping.
 * @augments {UnlitMaterial}
 */
export class LitMaterial extends UnlitMaterial {
  protected override _className = "LitMaterial";

  static readonly inspector = defineInspector<LitMaterial>({
    namespace: 'material',
    fields: {
      roughness: { header: 'Surface', order: 1, range: { min: 0, max: 1, step: 0.01 }, unit: '%', tooltip: '0%: polished, with small sharp highlights; 100%: matt' },
      metallic: { header: 'Surface', order: 2, range: { min: 0, max: 1, step: 0.01 }, unit: '%' },
      reflection: { header: 'Surface', order: 3, range: { min: 0, max: 1, step: 0.01 }, unit: '%', tooltip: 'How much it mirrors the sky and the reflection probes' },
      specularStrength: { header: 'Surface', order: 4, range: { min: 0, max: 2, step: 0.01 }, unit: '%', label: 'Shine', tooltip: "How strong the lights' highlights are" },
      normalMapStrength: { header: 'Surface', order: 5, range: { min: 0, max: 3, step: 0.01 }, unit: '%', label: 'Relief', tooltip: 'How deep the relief texture looks' },
      emissiveColor: { header: 'Own light', order: 6, label: 'Colour', tooltip: 'What shines by itself, also in the dark: a flame, a lit window. Black: nothing' },
      emissiveStrength: { header: 'Own light', order: 7, range: { min: 0, max: 20, step: 0.1 }, unit: '×', label: 'Strength', tooltip: 'Of the colour and of the own light texture. Over 1 it glows, with bloom' },
    },
  });

  /**
   * The built-in texture a shader binds in each empty extra map slot. A slot
   * holding it has no map of its own, so it is not saved.
   */
  static readonly EXTRA_MAP_DEFAULTS: Record<LitExtraMap, string> = {
    specularTex: BuiltinTextures.white,
    roughnessTex: BuiltinTextures.white,
    metallicRoughnessTex: BuiltinTextures.white,
    aoTex: BuiltinTextures.white,
    emissiveTex: BuiltinTextures.black,
  };

  /**
   * The strength of specular highlights.
   * @type {number}
   */
  public specularStrength: number = 0.5;
  /**
   * The roughness of the material's surface, affecting the size of specular highlights.
   * @type {number}
   */
  public roughness: number = 0.01;

  /**
   * The intensity of the normal map effect.
   * @type {number}
   */
  public normalMapStrength: number = 0.1;
  /**
   * How much the surface reflects what is around it (0 to 1): the sky, and
   * inside a reflection probe's box what the probe sees. `roughness` blurs it.
   * @type {number}
   */
  public reflection: number = 0;

  /**
   * How much of a metal the surface is (0 to 1), where it reflects: a metal's
   * reflection has its colour, and little other colour of its own.
   * @type {number}
   */
  public metallic: number = 0;

  /**
   * The light the surface gives of itself, all over it: a flame, a lit window.
   * It is seen in the dark, but lights nothing else: put a light beside it for that.
   */
  public emissiveColor: Color = new Color(0, 0, 0, 1);

  /** How strong the own light is: `emissiveColor` and `emissiveTex`. Over 1 it is brighter than white, and glows with bloom. */
  public emissiveStrength: number = 1;

  /**
   * The normal map texture object.
   * @type {Texture}
   */
  public normalTex?: Texture;
  public specularTex?: Texture;
  public roughnessTex?: Texture;
  /**
   * glTF 2.0 packed metallic-roughness texture (green = roughness, blue = metallic).
   * When set, overrides `roughnessTex` on the roughness map slot and modulates `metallic` by the blue channel.
   */
  public metallicRoughnessTex?: Texture;
  public aoTex?: Texture;
  public emissiveTex?: Texture;


  constructor() {
    super();
  }
  


  /**
   * Serializes the material's state to a JSON object.
   * @override
   * @returns {JsonSerializedData} - The JSON object representation.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      normalTex: this.normalTex?.toJsonObject(),
      ...this.extraMapsToJson(),
      specularStrength: this.specularStrength,
      roughness: this.roughness,
      normalMapStrength: this.normalMapStrength,
      reflection: this.reflection,
      metallic: this.metallic,
      emissiveColor: this.emissiveColor.toJsonObject(),
      emissiveStrength: this.emissiveStrength,
    };
  }

  /** The extra maps set on the material, by key; the built-in fillers are left out. */
  private extraMapsToJson(): JsonSerializedData {
    const json: JsonSerializedData = {};
    for (const key of LitMaterial.extraMapKeys()) {
      const tex = this[key];
      if (tex && tex.textureUri !== LitMaterial.EXTRA_MAP_DEFAULTS[key]) json[key] = tex.toJsonObject();
    }
    return json;
  }

  /**
   * Loads the extra maps found in a saved object. Used by the material and by
   * LitShader, for older files that have them beside the material.
   * @param jsonObject The object holding `specularTex`, `roughnessTex`, `aoTex` or `emissiveTex`.
   */
  public async extraMapsFromJson(jsonObject: JsonSerializedData): Promise<void> {
    for (const key of LitMaterial.extraMapKeys()) {
      const json = jsonObject?.[key];
      if (!json?.url || json.url === LitMaterial.EXTRA_MAP_DEFAULTS[key]) continue;
      const tex = await Resources.for().getTexture(json.url);
      tex.fromJson(json);
      this[key] = tex;
    }
  }

  /** The keys of the extra map slots. */
  static extraMapKeys(): LitExtraMap[] {
    return Object.keys(LitMaterial.EXTRA_MAP_DEFAULTS) as LitExtraMap[];
  }

  /**
   * Deserializes the material's state from a JSON object.
   * @override
   * @param {JsonSerializedData} jsonObject - The JSON object to deserialize from.
   * @returns {Promise<void>}
   */
  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    await super.fromJson(jsonObject);
    if(jsonObject["normalTex"]?.url){
      this.normalTex = await Resources.for().getTexture(jsonObject["normalTex"].url);
      this.normalTex.fromJson(jsonObject['normalTex']);
    }
    await this.extraMapsFromJson(jsonObject);
    // Files saved without a value keep the defaults.
    this.specularStrength = jsonObject['specularStrength'] ?? this.specularStrength;
    this.roughness = jsonObject['roughness'] ?? this.roughness;
    this.normalMapStrength = jsonObject['normalMapStrength'] ?? this.normalMapStrength;
    this.reflection = jsonObject['reflection'] ?? this.reflection;
    this.metallic = jsonObject['metallic'] ?? this.metallic;
    if (jsonObject['emissiveColor']) this.emissiveColor.fromJson(jsonObject['emissiveColor']);
    this.emissiveStrength = jsonObject['emissiveStrength'] ?? this.emissiveStrength;
  }

  /**
   * Creates a new instance of LitMaterial.
   * @override
   * @returns {LitMaterial} - A new LitMaterial instance.
   */
  static override instanciate(): LitMaterial {
    return new LitMaterial();
  }

  /**
   * Cleans up resources associated with the material, such as textures.
   */
  public override destroy(): void {
    super.destroy();
    if (this.normalTex) {
      this.normalTex.destroy();
    }
  }
}

/** The texture slots of a LitMaterial beside its main and normal maps. */
export type LitExtraMap = 'specularTex' | 'roughnessTex' | 'metallicRoughnessTex' | 'aoTex' | 'emissiveTex';
