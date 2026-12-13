import { JsonSerializable } from "../../core";
import { JsonSerializedData } from "../../interfaces";

/**
 * Defines the properties for the cone angles of a spotlight.
 * This class manages the inner and outer beam angles used to simulate a light cone.
 */
export class LightConeAngles extends JsonSerializable {
  /**
    The inner cone angle in degrees.
    @type {number}
   */
  public inner: number = 20.0; // Typical physical flashlight inner beam
  /**
    The outer cone angle in degrees.
    @type {number}
   */
  public outer: number = 30.0; // Typical physical flashlight outer beam

  /**
   * Creates an instance of LightConeAngles.
   */
  constructor() {
    super('LightConeAngles');
  }

  /**
   * Serializes the current instance data into a JSON structure.
   * @returns {JsonSerializedData} The serialized data object.
   */
  public override toJsonObject(): JsonSerializedData {
    return this.serializeAutomatically();
  }
  /**
   * Deserializes data from a JSON object into this instance.
   * @param {JsonSerializedData} jsonObject The data object to deserialize from.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.deserializeAutomatically(jsonObject);
  }
}