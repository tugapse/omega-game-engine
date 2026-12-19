import { JsonSerializedData } from "../interfaces";
import { Color } from "./color";
import { Colors } from "./colors";
import { JsonSerializable } from "./json-serializable";

/**
 * Defines the types of fog effects available for the scene.
 * @enum FogType
 */
export enum FogType {
  /** Linear fog falloff. */
  LINEAR = 0,
  /** Exponential fog falloff. */
  EXPONENTIAL = 1,
  /** Exponential squared fog falloff. */
  EXPONEMTIAL_SQUARED = 2,
}

/**
 * Represents the scene fog properties, controlling how atmospheric density affects rendering.
 * Implements JsonSerializable for easy serialization/deserialization.
 * @class SceneFog
 * @extends JsonSerializable
 */
export class SceneFog extends JsonSerializable {
  /** Whether scene fog is currently enabled. */
  enabled: boolean = true;
  /** The type of fog falloff to use (e.g., LINEAR, EXPONENTIAL). */
  fogType: number = FogType.LINEAR; // Default to Exp fog
  /** The distance at which fog effects begin to take effect. */
  distance: number = 0.01;
  /** The density or intensity of the fog. */
  density: number = 0.001;
  /** Controls the influence of height on fog density; 0.0 disables height fog. */
  heightFalloff: number = 0.0;
  /** The base height used for height-based fog calculations. */
  baseHeight: number = 0.0;
  /** The color of the fog. */
  color: Color = Colors.grey;
  /** When the scene's sky has an atmosphere, the fog has the colour of the sky behind it and not `color`. */
  colorFromSky: boolean = true;
  
  /**
   * Creates an instance of SceneFog.
   * @param name The name identifier for this fog instance.
   */
  constructor(public override name = 'Scene Fog') {
    super('SceneFog');
  }

  /**
   * Serializes the current state of the SceneFog object into a JSON-serializable data structure.
   * @returns {JsonSerializedData} The serialized data representation.
   */
  public override toJsonObject(): JsonSerializedData {
    return this.serializeAutomatically();
  }

  /**
   * Deserializes the SceneFog object from a provided JSON structure.
   * @param {JsonSerializedData} jsonObject The data structure containing fog properties.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.deserializeAutomatically(jsonObject);
  }
}