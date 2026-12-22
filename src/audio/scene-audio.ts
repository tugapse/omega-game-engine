import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { Camera } from '../entities/camera';
import type { Scene } from '../entities/scene';
import { SceneEntityBehaviour } from '../interfaces/scene-behaviour';
import { AudioEmitterBehaviour } from './audio-emitter-behaviour';
import { AudioBus, AudioEngine } from './audio-engine';
import { AudioListenerBehaviour } from './audio-listener-behaviour';
import { SmoothParam } from './audio-param';
import { AudioChannel, ChannelOutputs } from './channel';
import { ClipLibrary } from './clip-library';
import { LooseSoundOptions, PlayOptions, Emission } from './emission';
import { FilterChain } from './filters';
import { Sound } from './sound';
import type { ListenerPose } from './spatial';
import { AudioVoice, VoiceSource } from './voice';
import { VoiceClaim, VoicePool } from './voice-pool';

/** Options of a {@link SceneAudio}. */
export interface SceneAudioOptions {
  /** Where it sounds. Default: the game's own output (`Sound`). */
  engine?: AudioEngine;
  /** Where the files come from. Default: `Sound.clips`. */
  clips?: ClipLibrary;
  /** Sounds heard at the same time, at most; the quietest go on silently. Default 32. */
  maxVoices?: number;
}

/** Seconds a scene, or a repeating sound, takes to fall silent when it goes away. */
const FAREWELL = 0.2;

/**
 * @interface Place
 * @description Holds the state and channel information for an emitter within the scene audio system.
 */
interface Place {
  channel: AudioChannel;
  /** The emitter and its entity were active last frame. */
  active: boolean;
}

/**
 * @interface SceneNodes
 * @description Contains all the core audio nodes managed by the SceneAudio instance for a given engine context.
 */
interface SceneNodes {
  engine: AudioEngine;
  ctx: BaseAudioContext;
  buses: Map<AudioBus, GainNode>;
  reverb: GainNode;
  /** What the listener does to everything: its filters, then its volume. */
  ears: { chain: FilterChain; volume: GainNode; level: SmoothParam; insert: { input: AudioNode; output: AudioNode } };
}

/**
 * Makes a scene heard. Add it before the scene starts
 * (`scene.addBehaviour(new SceneAudio())`): the {@link AudioEmitterBehaviour}s
 * and {@link AudioListenerBehaviour}s of the scene join it by themselves.
 * Without an active listener, the main camera listens.
 * @class SceneAudio
 * @extends EntityBehaviour
 * @implements SceneEntityBehaviour
 */
export class SceneAudio extends EntityBehaviour implements SceneEntityBehaviour {
  protected override _className = 'SceneAudio';

  readonly clips: ClipLibrary;
  maxVoices: number;
  private readonly ownEngine: AudioEngine | null;
  private readonly emitters = new Map<AudioEmitterBehaviour, Place>();
  private readonly loose = new Set<AudioChannel>();
  private readonly listeners = new Set<AudioListenerBehaviour>();
  private nodes: SceneNodes | null = null;
  private lastTime = 0;
  private gone = false;

  /**
   * Creates an instance of SceneAudio.
   * @param {SceneAudioOptions} [options={}] Configuration options for the scene audio.
   */
  constructor(options: SceneAudioOptions = {}) {
    super();
    this.ownEngine = options.engine ?? null;
    this.clips = options.clips ?? Sound.clips;
    this.maxVoices = options.maxVoices ?? 32;
  }

  /**
   * The audio of a scene, or null when it has none.
   * @static
   * @param {Scene | null | undefined} scene The scene to check for SceneAudio.
   * @returns {SceneAudio | null} The SceneAudio instance if found, otherwise null.
   */
  static of(scene: Scene | null | undefined): SceneAudio | null {
    return (scene?.behaviours.find((b) => b instanceof SceneAudio) as SceneAudio | undefined) ?? null;
  }

  /**
   * Initializes the SceneAudio behaviour.
   * It scans the parent scene's entities to register all associated emitters and listeners.
   * @returns {boolean} True if initialization was successful, otherwise false.
   */
  override initialize(): boolean {
    for (const entity of (this.parent as Scene | undefined)?.objects ?? []) {
      for (const behaviour of entity.behaviours) {
        if (behaviour instanceof AudioEmitterBehaviour) this._addEmitter(behaviour);
        else if (behaviour instanceof AudioListenerBehaviour) this._addListener(behaviour);
      }
    }
    return super.initialize();
  }

  /**
   * Gets the active listener for the scene.
   * It returns the first active listener found; otherwise, it returns null, implying the main camera listens.
   * @returns {AudioListenerBehaviour | null} The active listener, or null.
   */
  get listener(): AudioListenerBehaviour | null {
    for (const listener of this.listeners) if (listener.active && listener.parent?.active) return listener;
    return null;
  }

  /**
   * Gets the current statistics of the scene audio.
   * @returns {{ voices: number; heard: number }} An object containing the total number of voices and the number of currently heard voices.
   */
  get stats(): { voices: number; heard: number } {
    let voices = 0;
    let heard = 0;
    for (const channel of this.channels()) {
      for (const voice of channel.voices) {
        voices++;
        if (voice._live) heard++;
      }
    }
    return { voices, heard };
  }

  /**
   * Plays a sound file without an associated emitter.
   * @param {string} uri The URI of the sound clip to play.
   * @param {ArrayLike<number>} position The 3D position [x, y, z] where the sound originates.
   * @param {LooseSoundOptions} [options={}] Options for playing the loose sound.
   * @returns {AudioVoice | null} The created AudioVoice, or null if playback cannot be initiated.
   */
  playLoose(uri: string, position: ArrayLike<number>, options: LooseSoundOptions = {}): AudioVoice | null {
    const { onEnded, ...settings } = options;
    const channel = new AudioChannel({ ...Emission.defaults(), ...settings });
    channel.position = [position[0], position[1], position[2]];
    const voice = this.start(channel, { clip: this.clips.peek(uri) ?? this.clips.get(uri) }, { onEnded });
    if (voice) this.loose.add(channel);
    return voice;
  }

  // --- used by the behaviours ---

  /**
   * @internal Registers an emitter with the scene audio system.
   * @param {AudioEmitterBehaviour} emitter The emitter to register.
   */
  _addEmitter(emitter: AudioEmitterBehaviour): void {
    if (this.gone || this.emitters.has(emitter)) return;
    this.emitters.set(emitter, { channel: new AudioChannel(emitter), active: false });
    for (const clip of emitter.clips) if (clip.uri) void this.clips.get(clip.uri);
  }

  /**
   * @internal Removes an emitter from the scene audio system.
   * Stops looping/infinite sounds gracefully and cleans up the channel.
   * @param {AudioEmitterBehaviour} emitter The emitter to remove.
   */
  _removeEmitter(emitter: AudioEmitterBehaviour): void {
    const place = this.emitters.get(emitter);
    if (!place) return;
    this.emitters.delete(emitter);
    for (const voice of place.channel.voices) if (voice.loop || voice.duration === Infinity) voice.stop(FAREWELL);
    if (place.channel.voices.size) this.loose.add(place.channel);
    else place.channel.close();
  }

  /**
   * @internal Retrieves all voices associated with a specific emitter.
   * @param {AudioEmitterBehaviour} emitter The emitter whose voices are requested.
   * @returns {Iterable<AudioVoice>} An iterable collection of the emitter's voices.
   */
  _voicesOf(emitter: AudioEmitterBehaviour): Iterable<AudioVoice> {
    return this.emitters.get(emitter)?.channel.voices ?? [];
  }

  /**
   * @internal Plays a sound originating from a specific emitter.
   * @param {AudioEmitterBehaviour} emitter The emitter to use for playback.
   * @param {VoiceSource} source The source data for the sound.
   * @param {PlayOptions} options Playback options.
   * @returns {AudioVoice | null} The created AudioVoice, or null if registration fails.
   */
  _play(emitter: AudioEmitterBehaviour, source: VoiceSource, options: PlayOptions): AudioVoice | null {
    this._addEmitter(emitter);
    const place = this.emitters.get(emitter);
    return place ? this.start(place.channel, source, options) : null;
  }

  /**
   * @internal Registers a listener with the scene audio system.
   * @param {AudioListenerBehaviour} listener The listener to register.
   */
  _addListener(listener: AudioListenerBehaviour): void {
    if (!this.gone) this.listeners.add(listener);
  }

  /**
   * @internal Unregisters a listener from the scene audio system.
   * @param {AudioListenerBehaviour} listener The listener to remove.
   */
  _removeListener(listener: AudioListenerBehaviour): void {
    this.listeners.delete(listener);
  }

  // --- scene behaviour hooks ---

  /**
   * Called before the scene updates. Pauses or resumes scene-wide audio based on the scene's running state.
   */
  beforeUpdate(): void {
    if (this.ownEngine || Sound.scene !== this) return;
    if ((this.parent as Scene).isRunning) Sound.release('scene');
    else Sound.hold('scene');
  }

  /**
   * Called after the scene updates. Updates the scene audio system state.
   * @description If no dedicated engine is set, it ensures the scene is registered with the global Sound system.
   */
  afterUpdate(): void {
    if (this.gone) return;
    if (!this.ownEngine && (!Sound.scene || !(Sound.scene.parent as Scene)?.isRunning)) Sound.setScene(this);
    this.step();
  }
  beforeDraw(): void {}
  afterDraw(): void {}

  /**
   * Brings every sound up to the context's time, and to where things are now.
   * This is the core update loop for spatial audio processing.
   */
  step(): void {
    this.followEmitters();
    const channels = this.channels();
    const engine = channels.some((c) => !c.silent) || this.nodes ? this.ownEngine ?? Sound.engine : null;
    if (!engine) return;
    const nodes = (this.nodes ??= this.build(engine));
    const now = nodes.ctx.currentTime;
    const elapsed = Math.max(0, now - this.lastTime);
    this.lastTime = now;

    const pose = this.pose();
    const claims: (VoiceClaim<AudioVoice> & { channel: AudioChannel })[] = [];
    for (const channel of channels) {
      channel.locate(pose);
      for (const voice of [...channel.voices]) {
        voice._advance(elapsed, now);
        if (voice._ended) channel.voices.delete(voice);
        else if (voice._ready) claims.push({ voice, channel, loudness: channel.loudness * voice.volume, live: voice._live });
      }
    }

    const heard = VoicePool.choose(claims, this.maxVoices);
    for (const { voice, channel } of claims) {
      if (heard.has(voice)) channel.open(nodes.ctx, this.outputs(nodes));
      else if (voice._live) voice._sleep();
    }
    for (const channel of channels) {
      channel.apply(nodes.ctx, this.outputs(nodes));
      if (this.loose.has(channel) && channel.silent) this.loose.delete(channel);
    }
    // Last, so that nothing is heard before its place and volume are set.
    for (const { voice, channel } of claims) {
      if (!heard.has(voice)) continue;
      voice._wake(nodes.ctx, channel.open(nodes.ctx, this.outputs(nodes)));
      voice._apply();
    }
    this.hear(nodes);
  }

  /**
   * Cleans up all resources associated with this SceneAudio instance when it is destroyed.
   * Stops all sounds gracefully.
   */
  override destroy(): void {
    if (this.gone) return;
    this.gone = true;
    if (Sound.scene === this) Sound.setScene(null);
    const channels = this.channels();
    const nodes = this.nodes;
    const close = () => {
      for (const channel of channels) channel.close();
      if (!nodes) return;
      for (const node of [...nodes.buses.values(), nodes.reverb]) node.disconnect();
      if (nodes.engine.getMixInsert() === nodes.ears.insert) nodes.engine.setMixInsert(null);
      nodes.ears.chain.dispose();
      nodes.ears.volume.disconnect();
    };
    this.emitters.clear();
    this.loose.clear();
    this.listeners.clear();
    this.nodes = null;
    if (!nodes || this.ownEngine || nodes.ctx.state !== 'running') return close();
    const now = nodes.ctx.currentTime;
    for (const node of [...nodes.buses.values(), nodes.reverb]) {
      node.gain.setValueAtTime(1, now);
      node.gain.linearRampToValueAtTime(0, now + FAREWELL);
    }
    setTimeout(close, FAREWELL * 1000 + 50);
  }

  // --- internals ---

  /**
   * @internal Retrieves all active audio channels managed by the scene (emitters + loose sounds).
   * @returns {AudioChannel[]} An array of all managed audio channels.
   */
  private channels(): AudioChannel[] {
    return [...[...this.emitters.values()].map((p) => p.channel), ...this.loose];
  }

  /**
   * @internal Starts a new audio voice on a given channel.
   * @param {AudioChannel} channel The channel to use for playback.
   * @param {VoiceSource} source The sound source data.
   * @param {PlayOptions} options Playback options.
   * @returns {AudioVoice | null} The created AudioVoice, or null if playback is suppressed.
   */
  private start(channel: AudioChannel, source: VoiceSource, options: PlayOptions): AudioVoice | null {
    if (this.gone) return null;
    const voice = new AudioVoice(channel.settings, source, options);
    // Before the first click a sound that plays once would be heard late, with all the others.
    if (!voice.loop && !('node' in source) && !this.ownEngine && !Sound.unlocked) return null;
    channel.voices.add(voice);
    return voice;
  }

  /**
   * @internal Updates the position and activity state of all registered emitters based on their current transforms.
   */
  private followEmitters(): void {
    for (const [emitter, place] of this.emitters) {
      const transform = emitter.transform;
      if (transform) {
        place.channel.position = transform.worldPosition;
        place.channel.direction = transform.forward;
      }
      const active = emitter.active && !!emitter.parent?.active;
      if (active === place.active) continue;
      place.active = active;
      if (active) {
        if (emitter.playOnStart) emitter.play();
      } else for (const voice of place.channel.voices) voice.stop();
    }
  }

  /**
   * @internal Calculates the current listener pose (position and orientation) for spatial audio calculations.
   * @returns {ListenerPose} The calculated pose.
   */
  private pose(): ListenerPose {
    const listener = this.listener;
    const camera = Camera.mainCamera?.transform;
    const body = listener?.transform ?? camera;
    if (!body) return { position: [0, 0, 0], forward: [0, 0, 1], up: [0, 1, 0] };
    const head = listener?.orientation === 'camera' && camera ? camera : body;
    return { position: body.worldPosition, forward: SceneAudio.unit(head.forward), up: SceneAudio.unit(head.up) };
  }

  /**
   * @internal Applies the listener's current filters and volume settings to the audio nodes.
   * @param {SceneNodes} nodes The audio nodes structure.
   */
  private hear(nodes: SceneNodes): void {
    const listener = this.listener;
    nodes.ears.chain.sync(listener?.filters ?? []);
    nodes.ears.level.set(Math.min(2, Math.max(0, listener?.volume ?? 1)));
  }

  /**
   * @internal Builds the necessary audio graph nodes for the scene based on the provided engine.
   * @param {AudioEngine} engine The audio engine context.
   * @returns {SceneNodes} The constructed audio node structure.
   */
  private build(engine: AudioEngine): SceneNodes {
    const ctx = engine.getContext();
    const reverb = ctx.createGain();
    reverb.connect(engine.getReverbBus());
    const chain = new FilterChain(ctx);
    const volume = ctx.createGain();
    chain.output.connect(volume);
    const insert = { input: chain.input, output: volume };
    engine.setMixInsert(insert);
    this.lastTime = ctx.currentTime;
    return { engine, ctx, buses: new Map(), reverb, ears: { chain, volume, level: new SmoothParam(volume.gain, ctx), insert } };
  }

  /**
   * @internal Provides the necessary output connections for the audio graph.
   * @param {SceneNodes} nodes The audio nodes structure.
   * @returns {ChannelOutputs} An object containing connections for reverb and custom buses.
   */
  private outputs(nodes: SceneNodes): ChannelOutputs {
    return {
      reverb: nodes.reverb,
      bus: (bus) => {
        let node = nodes.buses.get(bus);
        if (!node) {
          node = nodes.ctx.createGain();
          node.connect(nodes.engine.getBus(bus));
          nodes.buses.set(bus, node);
        }
        return node;
      },
    };
  }

  /**
   * @static
   * @internal Normalizes a 3D vector to unit length.
   * @param {ArrayLike<number>} v The input vector [x, y, z].
   * @returns {number[]} The normalized vector.
   */
  private static unit(v: ArrayLike<number>): number[] {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
  }
}