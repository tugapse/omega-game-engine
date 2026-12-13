import { JsonSerializable } from "../../core";
import { JsonSerializedData } from "../../interfaces";

/**
 * Defines the properties for light attenuation, controlling how light intensity diminishes with distance.
 * This class manages the coefficients used in the attenuation calculation.
 */
export class LightAttenuation extends JsonSerializable {
  /**
   * Creates an instance of LightAttenuation.
   */
  constructor() {
    super('LightAttenuation');
  }
  /**
   * The constant component of attenuation.
   * @type {number}
   */
  public constant: number = 0.2;
  /**
   * The linear component of attenuation.
   * @type {number}
   */
  public linear: number = 0.01; // 0.0 for strict physical inverse square law falloff
  /**
   * The quadratic component of attenuation.
   * @type {number}
   */
  public quadratic: number = 0.001; // 1.0 for strict physical inverse square law falloff

  /**
   * Serializes the LightAttenuation instance into a JSON-serializable data structure.
   * @returns {JsonSerializedData} The serialized data.
   */
  public override toJsonObject(): JsonSerializedData {
    return this.serializeAutomatically();
  }
  /**
   * Deserializes the LightAttenuation instance from a JSON data structure.
   * @param {JsonSerializedData} jsonObject The object containing the serialized data.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.deserializeAutomatically(jsonObject);
  }
}