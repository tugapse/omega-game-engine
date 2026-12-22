import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { AudioFilter, AudioFilters } from './filters';
import { SceneAudio } from './scene-audio';

/** Which way a listener faces. */
export type ListenerOrientation = 'camera' | 'entity';

/**
 * The ears of the game: sounds are heard from where its entity is. A scene
 * uses one, the first active; with none, the main camera listens.
 * @extends EntityBehaviour
 */
export class AudioListenerBehaviour extends EntityBehaviour {
  /**
   * Creates a new instance of AudioListenerBehaviour.
   * @returns {AudioListenerBehaviour} A new instance.
   */
  static override instanciate(): AudioListenerBehaviour {
    return new AudioListenerBehaviour();
  }
  protected override _className = 'AudioListenerBehaviour';

  /** The volume of everything, 0 to 2. */
  volume = 1;
  /**
   * 'camera': left and right are the screen's, whichever way the entity faces
   * (third person). 'entity': they are the entity's.
   */
  orientation: ListenerOrientation = 'camera';
  /** What everything heard goes through, in order. */
  filters: AudioFilter[] = [];

  /**
   * Initializes the behaviour, registering itself as a listener in the scene's audio system.
   * @returns {boolean} True if initialization was successful.
   */
  override initialize(): boolean {
    SceneAudio.of(this.parent?.scene)?._addListener(this);
    return super.initialize();
  }

  /**
   * Destroys the behaviour, unregistering itself from the scene's audio system.
   */
  override destroy(): void {
    SceneAudio.of(this.parent?.scene)?._removeListener(this);
  }

  /**
   * Retrieves the first filter of a specified type.
   * @template T The type of the filter to find.
   * @param {new (...args: any[]) => T} type The constructor of the filter type.
   * @returns {T | undefined} The first matching filter, or undefined if none is found.
   */
  getFilter<T extends AudioFilter>(type: new (...args: any[]) => T): T | undefined {
    return this.filters.find((f): f is T => f instanceof type);
  }

  /**
   * Serializes the behaviour's state into a JSON object.
   * @returns {JsonSerializedData} The serialized data.
   */
  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), filters: this.filters.map((f) => f.toJsonObject()) };
  }

  /**
   * Deserializes the behaviour from a JSON object.
   * @param {JsonSerializedData} json The JSON data to load from.
   */
  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    const { filters, ...rest } = json;
    this.deserializeAutomatically(rest);
    this.filters = AudioFilters.listFromJson(filters);
  }
}