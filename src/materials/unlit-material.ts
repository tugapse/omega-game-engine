import { Resources } from '../core/resources/resources';
import { vec2 } from "gl-matrix";
import { Vector2 } from "../core";
import { JsonSerializedData } from "../interfaces/json-serialized-data";
import { Texture } from "../textures/texture";
import { ColorMaterial } from "./color-material";
import { defineInspector } from "../core/inspector/inspector-spec";

/**
 * Represents a simple, unlit material that uses a color and a main texture.
 * @augments {ColorMaterial}
 */
export class UnlitMaterial extends ColorMaterial {

  protected override _className = "UnlitMaterial";

  static readonly inspector = defineInspector<UnlitMaterial>({
    namespace: 'material',
    fields: {
      alphaCutoff: { header: 'Surface', order: 1, range: { min: 0, max: 1, step: 0.01 }, unit: '%', label: 'Cut out', tooltip: 'Parts of the colour texture with less alpha than this are not drawn, hide nothing and cast no shadow; 0% draws them all' },
      uvScale: { header: 'Texture position', label: 'Repetitions', tooltip: 'How many times the textures repeat across and down' },
      uvOffset: { header: 'Texture position', label: 'Offset' },
    },
  });

  /**
   * The UV scaling factor for the main texture.
   * @type {vec2}
   */
  public uvScale: Vector2 = new Vector2(1, 1);
  /**
   * The UV offset for the main texture.
   * @type {vec2}
   */
  public uvOffset: Vector2 = new Vector2(0,0);
  /**
   * Above 0: texels of the main texture with less alpha than this (0 to 1) are
   * thrown away, so they hide nothing behind them and cast no shadow, and the
   * others are solid. For torn cloth, leaves, hair or fences.
   * @type {number}
   */
  public alphaCutoff: number = 0;
  /**
   * The main texture object.
   * @type {Texture}
   */
  public mainTex!: Texture;

  /**
   * Serializes the material's state to a JSON object.
   * @override
   * @returns {JsonSerializedData} - The JSON object representation.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      mainTex: this.mainTex?.toJsonObject(),
      uvScale: [...this.uvScale.vector],
      uvOffset: [...this.uvOffset.vector],
      alphaCutoff: this.alphaCutoff,
    };
  }

  /**
   * Deserializes the material's state from a JSON object.
   * @override
   * @param {JsonSerializedData} jsonObject - The JSON object to deserialize from.
   * @returns {Promise<void>}
   */
  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    super.fromJson(jsonObject);
    // Before anything is awaited: the renderer compiles its shader by it.
    this.alphaCutoff = jsonObject['alphaCutoff'] ?? this.alphaCutoff;
    if (jsonObject["mainTex"]?.url) {
      this.mainTex = await Resources.for().getTexture(jsonObject["mainTex"].url);
    }
    jsonObject['uvScale'] && this.uvScale.set(...jsonObject['uvScale']);
    jsonObject['uvOffset'] && this.uvOffset.set(...jsonObject['uvOffset']);
  }

  /**
   * Creates a new instance of UnlitMaterial.
   * @override
   * @returns {UnlitMaterial} - A new UnlitMaterial instance.
   */
  static override instanciate(): UnlitMaterial {
    return new UnlitMaterial();
  }

  /**
   * Destroys the material and releases associated resources, specifically the main texture.
   */
  public destroy(): void {
    if (this.mainTex) {
      this.mainTex.destroy();
    }
  }
}