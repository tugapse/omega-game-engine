import { EntityBehaviour } from './entity-behaviour';
import { Vector3 } from '../core/vector';
import { JsonSerializedData } from '../interfaces/json-serialized-data';

/**
 * @class RotateBehaviour
 * @description Implements a rotational behavior for an entity, causing it to rotate over time based on predefined speed and rotation angles.
 * @extends EntityBehaviour
 */
export class RotateBehaviour extends EntityBehaviour {
  /**
   * Creates an instance of RotateBehaviour.
   * @returns {RotateBehaviour} A new instance of RotateBehaviour.
   */
  static override instanciate(): RotateBehaviour {
    return new RotateBehaviour();
  }
  protected override _className = 'RotateBehaviour';

  /**
   * @property {Vector3} rotationAngle - The directional vector defining the axis and magnitude of rotation.
   */
  rotationAngle: Vector3 = new Vector3(0, 1, 0);
  /**
   * @property {number} speed - The rate at which the rotation occurs per unit of time.
   */
  speed = 0.005;

  /**
   * Updates the entity's rotation based on the elapsed time.
   * @param {number} ellapsed - The time elapsed since the last update.
   * @returns {void}
   */
  public override update(ellapsed: number): void {
    const velocity = this.speed * ellapsed;
    this.transform.rotate(
      this.rotationAngle.x * velocity,
      this.rotationAngle.y * velocity,
      this.rotationAngle.z * velocity,
    );
  }

  /**
   * Serializes the current state of the behaviour into a JSON structure.
   * @returns {JsonSerializedData} The serialized data object.
   */
  public override toJsonObject(): JsonSerializedData {
    return this.serializeAutomatically();
  }

  /**
   * Deserializes the behaviour state from a JSON structure.
   * @param {JsonSerializedData} jsonObject - The JSON data containing the state to load.
   * @returns {void}
   */
  public override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    this.deserializeAutomatically(jsonObject);
  }
}