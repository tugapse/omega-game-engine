import { Color, Transform } from "../../core";
import { EntityType } from "../../enums";
import { JsonSerializedData } from "../../interfaces";
import { Light } from "./light";
import { LightAttenuation } from "./light-attenuation";

/**
 * Represents a point light source, which emits light in all directions from a single point.
 * @augments {Light}
 */
export class PointLight extends Light {
  protected override _className = 'PointLight';
  /**
   * Gets the class name identifier for serialization.
   * @returns {string} The class name.
   */
  public static override get className() {
    return 'PointLight';
  }

  /**
   * The type of the entity, specifically set to LIGHT_POINT.
   * @override
   * @type {EntityType}
   */
  public override entityType: EntityType = EntityType.LIGHT_POINT;
  /**
   * The attenuation properties of the light.
   * @type {LightAttenuation}
   */
  public attenuation!: LightAttenuation;

  /** Distance the light reaches, in world units: the shadow's far plane and the cut-off for culling. */
  public range = 25;

  /**
   * Creates an instance of PointLight.
   * @param {string} name - The name of the light entity.
   */
  constructor(name: string) {
    super(name);
    this.entityType = EntityType.LIGHT_POINT;
    // Incandescent light bulb (approx 2800K)
    this.color = new Color(1.0, 0.85, 0.57, 1.0);
    this.attenuation = new LightAttenuation();
  }
  /**
   * Serializes the PointLight instance into a JSON structure.
   * @returns {JsonSerializedData} The serialized data.
   */
  public override toJsonObject(): JsonSerializedData {
    const result = this.serializeAutomatically();
    return result;
  }

  /**
   * Deserializes the PointLight instance from a JSON structure.
   * @param {JsonSerializedData} jsonObject - The JSON data to deserialize from.
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.deserializeAutomatically(jsonObject);
  }

  /**
   * Creates a new PointLight instance.
   *
   * @override
   * @param {string} [name="Light"] - The name of the point light.
   * @param {Transform} [transform] - The transform for the point light.
   * @returns {PointLight} - The newly created PointLight instance.
   */
  static override instanciate(
    name?: string,
    transform?: Transform,
  ): PointLight {
    return new PointLight(name || 'Light');
  }
}