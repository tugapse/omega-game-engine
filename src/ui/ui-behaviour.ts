// The base of every interface behaviour: what it saves is a list of its fields.
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { SavedFields } from '../core/saved-fields';
import { JsonSerializedData } from '../interfaces/json-serialized-data';

export abstract class UiBehaviour extends EntityBehaviour {
  /** The fields saved with the scene. */
  abstract get savedFields(): readonly string[];

  /** It and its entity are on: a hidden element does not draw or answer. */
  get enabled(): boolean {
    return this.active && !!this.parent?.active && this.parent.show;
  }

  override toJsonObject(): JsonSerializedData {
    return SavedFields.write(this, this.savedFields, super.toJsonObject());
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    SavedFields.read(this, this.savedFields, json);
  }
}
