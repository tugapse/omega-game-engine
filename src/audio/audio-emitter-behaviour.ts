import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import type { AudioBus } from './audio-engine';
import type { EmissionSettings, PlayOptions } from './emission';
import { AudioFilter, AudioFilters } from './filters';
import { SceneAudio } from './scene-audio';
import type { AudioRolloff } from './spatial';
import type { AudioVoice, VoiceSource } from './voice';

/** One of an emitter's sounds. */
export interface AudioClip {
  /** What scripts call it: `emitter.play('explosion')`. */
  name: string;
  /** The audio file. */
  uri: string;
}

/**
 * Plays sound where its entity is: louder near, quieter far, from the side it
 * is on. It needs a {@link SceneAudio} in the scene (the editor's Play and
 * exported games add it).
 *
 * ```ts
 * const emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
 * emitter.play('explosion');
 * ```
 */
export class AudioEmitterBehaviour extends EntityBehaviour implements EmissionSettings {
  /**
   * Creates an instance of AudioEmitterBehaviour.
   * @returns {AudioEmitterBehaviour} A new instance of AudioEmitterBehaviour.
   */
  static override instanciate(): AudioEmitterBehaviour {
    return new AudioEmitterBehaviour();
  }
  protected override _className = 'AudioEmitterBehaviour';

  /** The sounds it can play. With several, `play()` picks one by chance, never the same twice in a row. */
  clips: AudioClip[] = [];
  volume = 1;
  pitch = 1;
  /** Each playback's pitch goes up or down by chance by up to this part of it (0.1 = 10%), so repeats do not sound alike. */
  pitchVariation = 0;
  loop = false;
  /** Plays when the scene starts, and whenever its entity becomes active. */
  playOnStart = true;
  bus: AudioBus = 'sfx';

  spatial = 1;
  minDistance = 1;
  maxDistance = 50;
  rolloff: AudioRolloff = 'natural';
  cone = false;
  coneInner = 60;
  coneOuter = 120;
  coneVolume = 0.2;

  reverb = 0;
  /** What the sound goes through, in order. */
  filters: AudioFilter[] = [];

  /** Called when a sound of this emitter reaches its end (not when it is stopped). */
  onEnded?: (voice: AudioVoice) => void;

  private lastClip = -1;

  constructor() {
    super();
    this._serializationIgnoreKeys.push('onEnded', 'lastClip');
  }

  /**
   * Initializes the behaviour, registering the emitter with the scene's audio system.
   * @returns {boolean} True if initialization was successful.
   */
  override initialize(): boolean {
    this.audio?._addEmitter(this);
    return super.initialize();
  }

  /**
   * Destroys the behaviour, removing the emitter from the scene's audio system.
   */
  override destroy(): void {
    this.audio?._removeEmitter(this);
  }

  /**
   * Plays a sound over the ones already playing; one that repeats takes the
   * place of the one repeating.
   * @param clip A clip's name, or an audio file's URI. Without it, one of the clips by chance.
   * @param options Playback options, such as pitch or looping.
   * @returns {AudioVoice | null} The playback instance, to stop or change only that one; null when nothing plays.
   */
  play(clip?: string, options: PlayOptions = {}): AudioVoice | null {
    const audio = this.audio;
    if (!audio) return null;
    const uri = clip === undefined ? this.pickClip() : this.findClip(clip);
    if (!uri) return null;
    return this.start(audio, { clip: audio.clips.peek(uri) ?? audio.clips.get(uri) }, options);
  }

  /**
   * Plays samples a script made or decoded.
   * @param buffer The audio buffer to play.
   * @param options Playback options.
   * @returns {AudioVoice | null} The playback instance, or null if playback fails.
   */
  playBuffer(buffer: AudioBuffer, options: PlayOptions = {}): AudioVoice | null {
    const audio = this.audio;
    return audio && this.start(audio, { clip: buffer }, options);
  }

  /**
   * Puts a Web Audio node where the emitter is (a synthesizer, a microphone),
   * until the playback returned is stopped. The node must be of the game's
   * context: `Sound.engine?.getContext()`.
   * @param node The AudioNode to connect.
   * @param options Playback options.
   * @returns {AudioVoice | null} The playback instance, or null if playback fails.
   */
  connectSource(node: AudioNode, options: PlayOptions = {}): AudioVoice | null {
    return this.audio?._play(this, { node }, options) ?? null;
  }

  /**
   * Stops every sound of this emitter.
   * @param fade Seconds of fade out. Defaults to 0.
   */
  stop(fade = 0): void {
    for (const voice of this.audio?._voicesOf(this) ?? []) voice.stop(fade);
  }

  /**
   * Checks if any sound is currently playing from this emitter, even if too far away to be heard.
   * @returns {boolean} True if any voice is playing, false otherwise.
   */
  get isPlaying(): boolean {
    for (const voice of this.audio?._voicesOf(this) ?? []) if (voice.isPlaying) return true;
    return false;
  }

  /**
   * Retrieves a specific filter attached to this emitter by its type.
   * @template T The type of the audio filter.
   * @param type The constructor of the desired AudioFilter type.
   * @returns {T | undefined} The matching filter instance, or undefined if none is found.
   */
  getFilter<T extends AudioFilter>(type: new (...args: any[]) => T): T | undefined {
    return this.filters.find((f): f is T => f instanceof type);
  }

  /**
   * Serializes the behaviour's state into a JSON object.
   * @returns {JsonSerializedData} The serialized data.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(), ...this.serializeAutomatically(),
      clips: this.clips.map(({ name, uri }) => ({ name, uri })),
      filters: this.filters.map((f) => f.toJsonObject()),
    };
  }

  /**
   * Deserializes the behaviour's state from a JSON object.
   * @param json The JSON data containing the state.
   */
  override fromJson(json: JsonSerializedData): void {
    super.fromJson(json);
    const { clips, filters, ...rest } = json;
    this.deserializeAutomatically(rest);
    this.clips = Array.isArray(clips) ? clips.map((c) => ({ name: String(c?.name ?? ''), uri: String(c?.uri ?? '') })) : [];
    this.filters = AudioFilters.listFromJson(filters);
  }

  /**
   * Gets the associated SceneAudio instance for this emitter's context.
   * @returns {SceneAudio | null} The SceneAudio object, or null if not available.
   */
  private get audio(): SceneAudio | null {
    return SceneAudio.of(this.parent?.scene);
  }

  /**
   * Starts a new audio playback instance.
   * @param audio The SceneAudio instance managing the audio context.
   * @param source The source configuration (clip or buffer).
   * @param options Playback options.
   * @returns {AudioVoice | null} The newly created AudioVoice, or null on failure.
   */
  private start(audio: SceneAudio, source: VoiceSource, options: PlayOptions): AudioVoice | null {
    if (options.loop ?? this.loop) {
      for (const voice of audio._voicesOf(this)) if (voice.loop && voice.duration !== Infinity) voice.stop();
    }
    const pitch = (options.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * Math.max(0, this.pitchVariation));
    const voice: AudioVoice | null = audio._play(this, source, {
      ...options, pitch,
      onEnded: () => {
        options.onEnded?.();
        if (voice) this.onEnded?.(voice);
      },
    });
    return voice;
  }

  /**
   * Selects a random clip, ensuring it is not the same as the last played clip if multiple clips exist.
   * @returns {string | null} The URI of the selected clip, or null if no clips are available.
   */
  private pickClip(): string | null {
    const count = this.clips.length;
    if (!count) return null;
    let index = Math.floor(Math.random() * count);
    if (index === this.lastClip && count > 1) index = (index + 1 + Math.floor(Math.random() * (count - 1))) % count;
    this.lastClip = index;
    return this.clips[index].uri || null;
  }

  /**
   * Finds the URI corresponding to a clip name or uses the string directly if it looks like a URI.
   * @param clip The name or URI string to look up.
   * @returns {string | null} The URI if found, or null if not found and not a valid URI format.
   */
  private findClip(clip: string): string | null {
    const named = this.clips.find((c) => c.name === clip);
    if (named) return named.uri || null;
    if (/[:/.]/.test(clip)) return clip;
    console.warn(`AudioEmitterBehaviour: '${this.parent?.name}' has no sound called '${clip}'. Sounds: ${this.clips.map((c) => c.name).join(', ') || 'none'}.`);
    return null;
  }
}