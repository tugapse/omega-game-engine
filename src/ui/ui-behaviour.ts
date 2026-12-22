/**
 * @fileoverview Defines the base class for UI behavior components, extending EntityBehaviour.
 * This class manages how UI elements serialize and deserialize their state, specifically
 * by tracking a list of fields that need to be saved with the scene.
 */
// The base of every interface behaviour: what it saves is a list of its fields.
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { SavedFields } from '../core/saved-fields';
import { JsonSerializedData } from '../interfaces/json-serialized-data';

/**
 * @class UiBehaviour
 * @description The base class for UI interface behaviors. It extends EntityBehaviour
 * and provides mechanisms for serialization/deserialization based on a defined set of saved fields.
 * @abstract
 */
export abstract class UiBehaviour extends EntityBehaviour {
  /**
   * @abstract
   * @returns {readonly string[]} A list of field names that this behavior should save when serializing.
   */
  abstract get savedFields(): readonly string[];

  /**
   * @description Determines if the behavior is currently enabled (visible and active).
   * It is enabled only if the behavior itself is active, its parent entity is active, and the parent entity is set to show.
   * @returns {boolean} True if the behavior is enabled, false otherwise.
   */
  get enabled(): boolean {
    return this.active && !!this.parent?.active && this.parent.show;
  }

  /**
   * @description Serializes the current state of the behavior into a JSON structure.
   * It uses SavedFields.write to include the data corresponding to the fields defined in savedFields.
   * @returns {JsonSerializedData} The serialized data object.
   */
  override toJsonObject(): JsonSerializedData {
    return SavedFields.write(this, this.savedFields, super.toJsonObject());
  }

  /**
   * @description Deserializes the behavior state from a JSON structure.
   * It first calls the superclass deserialization and then uses SavedFields.read to populate fields based on savedFields.
   * @param {JsonSerializedData} json The JSON data containing the state to load.
   */
  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    SavedFields.read(this, this.savedFields, json);
  }
}