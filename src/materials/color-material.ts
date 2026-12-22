import { Color } from "../core/color";
import { JsonSerializable } from "../core/json-serializable";
import { JsonSerializedData } from "../interfaces/json-serialized-data";
import { defineInspector } from "../core/inspector/inspector-spec";

/**
 * Represents a simple material with a single color property.
 * @augments {JsonSerializable}
 */
export class ColorMaterial extends JsonSerializable {
  /** How the editor's generic material inspector shows it (materials of other shaders). */
  static readonly inspector = defineInspector<ColorMaterial>({
    namespace: 'material',
    fields: {
      color: { header: 'Surface', order: 0, label: 'Colour' },
      assetUri: { hidden: true },
    },
  });


  /**
   * Creates an instance of ColorMaterial.
   */
  constructor(){
    super("ColorMaterial");
  }

  /**
   * Gets the type name of this material.
   * @returns {string} The class name.
   */
  public get type(): string { return this.constructor.name; }

  /**
   * Creates a new instance of ColorMaterial.
   *
   * @returns {ColorMaterial} A new ColorMaterial instance.
   */
  public static instanciate(): ColorMaterial {
    return new ColorMaterial();
  }


  /**
   * The color of the material.
   * @type {Color}
   */
  public color: Color = new Color();

  /**
   * The material file (`.mat`) this material is, when renderers share it;
   * '' for a material of its own. Scenes keep a copy of the material beside
   * the name, drawn until the file is loaded.
   */
  public assetUri = '';

  /**
   * Serializes the material's state to a JSON object.
   * @override
   * @returns {JsonSerializedData} The JSON object representation.
   */
  public override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      name:this.name,
      color: this.color.toJsonObject(),
      ...(this.assetUri ? { assetUri: this.assetUri } : {}),
    };
  }

  /**
   * Deserializes the material's state from a JSON object.
   * @override
   * @param {JsonSerializedData} jsonObject The JSON object to deserialize from.
   * @returns {void}
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.assetUri = jsonObject['assetUri'] ?? this.assetUri;
    this.name = jsonObject['name'];
    this.color = Color.createFromJsonData(jsonObject['color']);
  }
}