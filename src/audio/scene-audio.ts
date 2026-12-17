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

interface Place {
  channel: AudioChannel;
  /** The emitter and its entity were active last frame. */
  active: boolean;
}

/** The audio nodes a scene makes in an engine. */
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

  constructor(options: SceneAudioOptions = {}) {
    super();
    this.ownEngine = options.engine ?? null;
    this.clips = options.clips ?? Sound.clips;
    this.maxVoices = options.maxVoices ?? 32;
  }

  /** The audio of a scene, or null when it has none. */
  static of(scene: Scene | null | undefined): SceneAudio | null {
    return (scene?.behaviours.find((b) => b instanceof SceneAudio) as SceneAudio | undefined) ?? null;
  }

  override initialize(): boolean {
    for (const entity of (this.parent as Scene | undefined)?.objects ?? []) {
      for (const behaviour of entity.behaviours) {
        if (behaviour instanceof AudioEmitterBehaviour) this._addEmitter(behaviour);
        else if (behaviour instanceof AudioListenerBehaviour) this._addListener(behaviour);
      }
    }
    return super.initialize();
  }

  /** The listener that counts: the first active one. Null when the camera listens. */
  get listener(): AudioListenerBehaviour | null {
    for (const listener of this.listeners) if (listener.active && listener.parent?.active) return listener;
    return null;
  }

  /** Sounds playing, heard or not, and how many of them are being heard. */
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

  /** Plays a file without an emitter; see `Sound.playAt`. */
  playLoose(uri: string, position: ArrayLike<number>, options: LooseSoundOptions = {}): AudioVoice | null {
    const { onEnded, ...settings } = options;
    const channel = new AudioChannel({ ...Emission.defaults(), ...settings });
    channel.position = [position[0], position[1], position[2]];
    const voice = this.start(channel, { clip: this.clips.peek(uri) ?? this.clips.get(uri) }, { onEnded });
    if (voice) this.loose.add(channel);
    return voice;
  }

  // --- used by the behaviours ---

  /** @internal */
  _addEmitter(emitter: AudioEmitterBehaviour): void {
    if (this.gone || this.emitters.has(emitter)) return;
    this.emitters.set(emitter, { channel: new AudioChannel(emitter), active: false });
    for (const clip of emitter.clips) if (clip.uri) void this.clips.get(clip.uri);
  }

  /** @internal What was playing once plays to its end where it was; what repeats stops. */
  _removeEmitter(emitter: AudioEmitterBehaviour): void {
    const place = this.emitters.get(emitter);
    if (!place) return;
    this.emitters.delete(emitter);
    for (const voice of place.channel.voices) if (voice.loop || voice.duration === Infinity) voice.stop(FAREWELL);
    if (place.channel.voices.size) this.loose.add(place.channel);
    else place.channel.close();
  }

  /** @internal */
  _voicesOf(emitter: AudioEmitterBehaviour): Iterable<AudioVoice> {
    return this.emitters.get(emitter)?.channel.voices ?? [];
  }

  /** @internal */
  _play(emitter: AudioEmitterBehaviour, source: VoiceSource, options: PlayOptions): AudioVoice | null {
    this._addEmitter(emitter);
    const place = this.emitters.get(emitter);
    return place ? this.start(place.channel, source, options) : null;
  }

  /** @internal */
  _addListener(listener: AudioListenerBehaviour): void {
    if (!this.gone) this.listeners.add(listener);
  }

  /** @internal */
  _removeListener(listener: AudioListenerBehaviour): void {
    this.listeners.delete(listener);
  }

  // --- scene behaviour hooks ---

  /** Sounds stand still while the scene is paused. */
  beforeUpdate(): void {
    if (this.ownEngine || Sound.scene !== this) return;
    if ((this.parent as Scene).isRunning) Sound.release('scene');
    else Sound.hold('scene');
  }

  /** After the entities moved: brings every sound up to date. */
  afterUpdate(): void {
    if (this.gone) return;
    if (!this.ownEngine && (!Sound.scene || !(Sound.scene.parent as Scene)?.isRunning)) Sound.setScene(this);
    this.step();
  }
  beforeDraw(): void {}
  afterDraw(): void {}

  /** Brings every sound up to the context's time, and to where things are now. */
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

  private channels(): AudioChannel[] {
    return [...[...this.emitters.values()].map((p) => p.channel), ...this.loose];
  }

  private start(channel: AudioChannel, source: VoiceSource, options: PlayOptions): AudioVoice | null {
    if (this.gone) return null;
    const voice = new AudioVoice(channel.settings, source, options);
    // Before the first click a sound that plays once would be heard late, with all the others.
    if (!voice.loop && !('node' in source) && !this.ownEngine && !Sound.unlocked) return null;
    channel.voices.add(voice);
    return voice;
  }

  /** Where the emitters are now, and what starts or stops with them. */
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

  private pose(): ListenerPose {
    const listener = this.listener;
    const camera = Camera.mainCamera?.transform;
    const body = listener?.transform ?? camera;
    if (!body) return { position: [0, 0, 0], forward: [0, 0, 1], up: [0, 1, 0] };
    const head = listener?.orientation === 'camera' && camera ? camera : body;
    return { position: body.worldPosition, forward: SceneAudio.unit(head.forward), up: SceneAudio.unit(head.up) };
  }

  /** The listener's filters and volume, over everything. */
  private hear(nodes: SceneNodes): void {
    const listener = this.listener;
    nodes.ears.chain.sync(listener?.filters ?? []);
    nodes.ears.level.set(Math.min(2, Math.max(0, listener?.volume ?? 1)));
  }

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

  private static unit(v: ArrayLike<number>): number[] {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
  }
}

