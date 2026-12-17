import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { AudioFilter, AudioFilters } from './filters';
import { SceneAudio } from './scene-audio';

/** Which way a listener faces. */
export type ListenerOrientation = 'camera' | 'entity';

/**
 * The ears of the game: sounds are heard from where its entity is. A scene
 * uses one, the first active; with none, the main camera listens.
 */
export class AudioListenerBehaviour extends EntityBehaviour {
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

  override initialize(): boolean {
    SceneAudio.of(this.parent?.scene)?._addListener(this);
    return super.initialize();
  }

  override destroy(): void {
    SceneAudio.of(this.parent?.scene)?._removeListener(this);
  }

  /** The first filter of a kind. */
  getFilter<T extends AudioFilter>(type: new (...args: any[]) => T): T | undefined {
    return this.filters.find((f): f is T => f instanceof type);
  }

  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), filters: this.filters.map((f) => f.toJsonObject()) };
  }

  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    const { filters, ...rest } = json;
    this.deserializeAutomatically(rest);
    this.filters = AudioFilters.listFromJson(filters);
  }
}
