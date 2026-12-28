/**
 * @file SkyboxMaterial.ts
 * @description Defines the SkyboxMaterial class, which extends CubemapMaterial to provide
 * procedural sky properties like sky color, horizon color, ground color, and an exponent.
 * This material is used to render skybox effects in the engine.
 */
import { Color, NumberRange } from "../core";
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

  /** The sky's colours come from the sun's height, through air like the Earth's, and not from the ones above (the ground's is still used). */
  public atmosphere = false;
  /** Haze in the air: 1 on a clear day, 10 on a dull one. */
  public turbidity = new NumberRange(2, 0, 20, 0.1);
  /** How much air there is: 1 as on the Earth. More makes deeper blues and redder sunsets. */
  public airDensity = new NumberRange(1, 0, 5, 0.05);
  /** Tints the light of the air. */
  public airColor: Color = new Color(1, 1, 1, 1);
  /** Multiplies the light of the air. */
  public skyBrightness = new NumberRange(1, 0, 4, 0.05);
  /** The light the sky has at night. */
  public nightColor: Color = new Color(0.01, 0.016, 0.036, 1);
  /** Height of the place over the sea (m): the higher, the darker the sky. */
  public altitude = new NumberRange(200, 0, 50000, 100);

  /** A picture of the whole sky, twice as wide as high, in place of the colours: the URI of an .hdr, of an image or of a .cubemap. An atmosphere comes first. */
  public panorama = '';
  /** Turns it around (degrees). */
  public panoramaRotation = new NumberRange(0, 0, 360, 1);
  /** Multiplies its light. */
  public panoramaExposure = new NumberRange(1, 0, 8, 0.05);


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
      atmosphere: this.atmosphere,
      turbidity: this.turbidity.toJsonObject(),
      airDensity: this.airDensity.toJsonObject(),
      airColor: this.airColor.toJsonObject(),
      skyBrightness: this.skyBrightness.toJsonObject(),
      nightColor: this.nightColor.toJsonObject(),
      altitude: this.altitude.toJsonObject(),
      panorama: this.panorama,
      panoramaRotation: this.panoramaRotation.toJsonObject(),
      panoramaExposure: this.panoramaExposure.toJsonObject(),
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
    // Skies saved before there was an atmosphere keep their colours.
    this.atmosphere = !!jsonObject['atmosphere'];
    this.panorama = jsonObject['panorama'] ?? '';
    for (const key of ['turbidity', 'airDensity', 'airColor', 'skyBrightness', 'nightColor', 'altitude', 'panoramaRotation', 'panoramaExposure'] as const)
      if (jsonObject[key]) this[key].fromJson(jsonObject[key]);
  }

}