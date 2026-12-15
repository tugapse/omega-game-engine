/**
 * @file SkyboxMaterial.ts
 * @description Defines the SkyboxMaterial class, which extends CubemapMaterial to provide
 * procedural sky properties like sky color, horizon color, ground color, and an exponent.
 * This material is used to render skybox effects in the engine.
 */
import { Color } from "../core";
import { JsonSerializedData } from "../interfaces";
import { CubemapMaterial } from "./cubemap-material";


/**
 * Represents a material specifically designed for rendering skyboxes.
 * It inherits from CubemapMaterial and adds procedural color properties.
 * @extends CubemapMaterial
 */
export class SkyboxMaterial extends CubemapMaterial {

  /**
   * @protected
   * @type {string} The internal class name identifier.
   */
  protected override _className: string = "SkyboxMaterial";

    // Procedural sky properties
  /**
   * The primary color used for the skybox.
   * @type {Color}
   */
  public skyColor: Color = new Color(0.35, 0.53, 0.7, 1.0);
  /**
   * The color used for the horizon area.
   * @type {Color}
   */
  public horizonColor: Color = new Color(0.7, 0.75, 0.8, 1.0); 
  /**
   * The color used for the ground plane representation within the skybox context.
   * @type {Color}
   */
  public groundColor: Color = new Color(0.2, 0.2, 0.2, 1.0);
  /**
   * The exponent controlling the falloff or intensity of the sky effect.
   * @type {number}
   */
  public exponent: number = 0.6;


  /**
   * Serializes the SkyboxMaterial instance into a JSON-compatible data structure.
   * @returns {JsonSerializedData} The serialized data object.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      horizonColor: this.horizonColor.toJsonObject(),
      skyColor: this.skyColor.toJsonObject(),
      groundColor: this.groundColor.toJsonObject(),
      exponent: this.exponent,
    }
  }

  /**
   * Deserializes the SkyboxMaterial instance from a JSON data structure.
   * @param {JsonSerializedData} jsonObject The data object containing material properties.
   * @returns {Promise<void>} A promise that resolves when the material has been fully initialized.
   */
  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    await super.fromJson(jsonObject);
    this.horizonColor = Color.createFromJsonData(jsonObject['horizonColor']);
    this.skyColor = Color.createFromJsonData(jsonObject['skyColor']);
    this.groundColor = Color.createFromJsonData(jsonObject['groundColor']);
    this.exponent = jsonObject['exponent'] || this.exponent;   
    
  }

}