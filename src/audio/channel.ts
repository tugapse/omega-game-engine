import type { AudioBus } from './audio-engine';
import { SmoothParam } from './audio-param';
import type { EmissionSettings } from './emission';
import { FilterChain } from './filters';
import { ListenerPose, SpatialMix, SpatialAudio } from './spatial';
import type { AudioVoice } from './voice';

/**
 * Where a channel's sound goes.
 * @interface
 */
export interface ChannelOutputs {
  /**
   * Gets the AudioNode connected to a specific audio bus.
   * @param bus The AudioBus identifier.
   * @returns The corresponding AudioNode.
   */
  bus(bus: AudioBus): AudioNode;
  /**
   * Gets the AudioNode connected to the reverb effect.
   * @returns The reverb AudioNode.
   */
  reverb: AudioNode;
}

/** The panner spreads a sound over both ears and it gets quieter: 3D and 2D sounds should match up close. */
const PANNER_LOSS = Math.SQRT2;

/**
 * @interface
 * @description Defines the internal audio nodes associated with an AudioChannel.
 */
interface ChannelNodes {
  /** The filter chain applied to the audio signal. */
  chain: FilterChain;
  /** The gain node controlling overall volume. */
  volume: GainNode;
  /** The gain node controlling the panned signal volume. */
  panned: GainNode;
  /** The PannerNode responsible for 3D spatialization. */
  panner: PannerNode;
  /** The gain node for the direct sound path. */
  direct: GainNode;
  /** The gain node for the send signal to reverb. */
  send: GainNode;
  /** Smooth parameters controlling the gain values over time. */
  params: { volume: SmoothParam; panned: SmoothParam; direct: SmoothParam; send: SmoothParam };
  /** The target AudioBus for the channel's output. */
  bus: AudioBus;
}

/**
 * One place sound comes from, and the voices playing there:
 *
 * ```
 * voices → volume → filters ┬→ 3D panner ┐
 *                           ├→ direct ───┴→ bus
 *                           └→ send → shared reverb
 * ```
 *
 * The audio nodes exist only while something is heard.
 * @class
 */
export class AudioChannel {
  /** Set of active voices contributing sound to this channel. */
  readonly voices = new Set<AudioVoice>();
  /** The physical position of the sound source in 3D space [x, y, z]. */
  position: ArrayLike<number> = [0, 0, 0];
  /** The direction the emitter points, used for cone calculations [x, y, z]. */
  direction: ArrayLike<number> = [0, 0, 1];
  /** The set of audio nodes for this channel, null until opened. */
  private nodes: ChannelNodes | null = null;
  /** The calculated spatial mix parameters for the current listener pose. */
  private mix: SpatialMix = { panned: 0, direct: 0, send: 0, position: [0, 0, -1] };
  /** Timestamp when the channel last registered activity, used for cleanup. */
  private quietSince: number | null = null;

  /**
   * Creates an instance of AudioChannel.
   * @param settings The emission settings defining the channel's properties (volume, bus, etc.).
   */
  constructor(readonly settings: EmissionSettings) {}

  /**
   * Works out how the listener hears this place based on current spatial parameters.
   * @param listener The current pose of the listener in the audio scene.
   */
  locate(listener: ListenerPose): void {
    this.mix = SpatialAudio.mix(this.settings, this.position, this.direction, listener);
  }

  /**
   * Calculates the overall loudness of the channel for the listener, factoring in spatial mixing.
   * @returns The calculated loudness factor.
   */
  get loudness(): number {
    const { panned, direct, send } = this.mix;
    return this.volume * Math.max(panned + direct, send * this.reverb);
  }

  /**
   * Opens the audio channel, building the necessary audio nodes if they do not exist.
   * @param ctx The base audio context.
   * @param outputs The output definitions providing access to buses and reverb.
   * @returns The main volume gain node of the channel, which voices should connect to.
   */
  open(ctx: BaseAudioContext, outputs: ChannelOutputs): AudioNode {
    this.nodes ??= this.build(ctx, outputs);
    return this.nodes.volume;
  }

  /**
   * Applies the current state (volume, panning, position) to the audio nodes.
   * It manages node lifecycle, ensuring nodes are freed when silent for a duration.
   * @param ctx The base audio context.
   * @param outputs The output definitions providing access to buses and reverb.
   */
  apply(ctx: BaseAudioContext, outputs: ChannelOutputs): void {
    const nodes = this.nodes;
    if (!nodes) return;
    if ([...this.voices].some((v) => v._live)) this.quietSince = null;
    else if (this.quietSince === null) this.quietSince = ctx.currentTime;
    else if (ctx.currentTime - this.quietSince > nodes.chain.tail + 0.1) return this.free();

    if (nodes.bus !== this.settings.bus) {
      nodes.panner.disconnect();
      nodes.direct.disconnect();
      this.toBus(nodes, outputs);
    }
    nodes.chain.sync(this.settings.filters);
    nodes.params.volume.set(this.volume);
    nodes.params.panned.set(this.mix.panned * PANNER_LOSS);
    nodes.params.direct.set(this.mix.direct);
    nodes.params.send.set(this.mix.send * this.reverb);
    const [x, y, z] = this.mix.position;
    AudioChannel.place(nodes.panner, x, y, z);
  }

  /**
   * Checks if the channel is completely silent (no nodes and no active voices).
   * @returns True if the channel is silent, false otherwise.
   */
  get silent(): boolean {
    return !this.nodes && !this.voices.size;
  }

  /**
   * Stops all active voices immediately and releases the channel's audio nodes.
   */
  close(): void {
    for (const voice of this.voices) voice._end();
    this.voices.clear();
    this.free();
  }

  /**
   * Releases the audio nodes associated with this channel, allowing voices to continue silently if necessary.
   * This is called when the channel is determined to be quiet for a sufficient duration.
   */
  private free(): void {
    const nodes = this.nodes;
    this.nodes = null;
    this.quietSince = null;
    if (!nodes) return;
    nodes.volume.disconnect();
    nodes.chain.dispose();
    for (const node of [nodes.panned, nodes.panner, nodes.direct, nodes.send]) node.disconnect();
  }

  /**
   * Gets the configured volume, clamped between 0 and 2.
   * @returns The effective volume multiplier.
   */
  private get volume(): number {
    return Math.min(2, Math.max(0, this.settings.volume));
  }

  /**
   * Gets the configured reverb send level, clamped between 0 and 1.
   * @returns The effective reverb multiplier.
   */
  private get reverb(): number {
    return Math.min(1, Math.max(0, this.settings.reverb));
  }

  /**
   * Builds and initializes all necessary Web Audio API nodes for the channel.
   * @param ctx The base audio context.
   * @param outputs The output definitions.
   * @returns The fully constructed ChannelNodes object.
   */
  private build(ctx: BaseAudioContext, outputs: ChannelOutputs): ChannelNodes {
    const volume = ctx.createGain();
    const chain = new FilterChain(ctx);
    const panned = ctx.createGain();
    const direct = ctx.createGain();
    const send = ctx.createGain();
    const panner = ctx.createPanner();
    // A stereo file comes from one point in 3D: both sides together.
    panned.channelCount = 1;
    panned.channelCountMode = 'explicit';
    // The distance is in the gains, so the panner only gives the direction.
    panner.panningModel = 'HRTF';
    panner.rolloffFactor = 0;
    volume.connect(chain.input);
    chain.output.connect(panned);
    chain.output.connect(direct);
    chain.output.connect(send);
    panned.connect(panner);
    send.connect(outputs.reverb);
    const nodes: ChannelNodes = {
      chain, volume, panned, panner, direct, send, bus: this.settings.bus,
      params: {
        volume: new SmoothParam(volume.gain, ctx), panned: new SmoothParam(panned.gain, ctx),
        direct: new SmoothParam(direct.gain, ctx), send: new SmoothParam(send.gain, ctx),
      },
    };
    this.toBus(nodes, outputs);
    return nodes;
  }

  /**
   * Connects the channel's direct and panned outputs to the specified AudioBus.
   * @param nodes The channel nodes to configure.
   * @param outputs The output definitions.
   */
  private toBus(nodes: ChannelNodes, outputs: ChannelOutputs): void {
    nodes.bus = this.settings.bus;
    const bus = outputs.bus(nodes.bus);
    nodes.panner.connect(bus);
    nodes.direct.connect(bus);
  }

  /**
   * Puts a panner around the listener, who stays at the origin. Set straight:
   * browsers smooth the direction themselves, and automation costs more.
   * @static
   * @param panner The PannerNode to configure.
   * @param x The X coordinate.
   * @param y The Y coordinate.
   * @param z The Z coordinate.
   */
  private static place(panner: PannerNode, x: number, y: number, z: number): void {
    if (panner.positionX) {
      if (panner.positionX.value !== Math.fround(x)) panner.positionX.value = x;
      if (panner.positionY.value !== Math.fround(y)) panner.positionY.value = y;
      if (panner.positionZ.value !== Math.fround(z)) panner.positionZ.value = z;
    } else (panner as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(x, y, z);
  }
}