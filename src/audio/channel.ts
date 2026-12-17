import type { AudioBus } from './audio-engine';
import { SmoothParam } from './audio-param';
import type { EmissionSettings } from './emission';
import { FilterChain } from './filters';
import { ListenerPose, SpatialMix, SpatialAudio } from './spatial';
import type { AudioVoice } from './voice';

/** Where a channel's sound goes. */
export interface ChannelOutputs {
  bus(bus: AudioBus): AudioNode;
  reverb: AudioNode;
}

/** The panner spreads a sound over both ears and it gets quieter: 3D and 2D sounds should match up close. */
const PANNER_LOSS = Math.SQRT2;

interface ChannelNodes {
  chain: FilterChain;
  volume: GainNode;
  panned: GainNode;
  panner: PannerNode;
  direct: GainNode;
  send: GainNode;
  params: { volume: SmoothParam; panned: SmoothParam; direct: SmoothParam; send: SmoothParam };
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
 */
export class AudioChannel {
  readonly voices = new Set<AudioVoice>();
  position: ArrayLike<number> = [0, 0, 0];
  /** Where the emitter points, for its cone. */
  direction: ArrayLike<number> = [0, 0, 1];
  private nodes: ChannelNodes | null = null;
  private mix: SpatialMix = { panned: 0, direct: 0, send: 0, position: [0, 0, -1] };
  private quietSince: number | null = null;

  constructor(readonly settings: EmissionSettings) {}

  /** Works out how the listener hears this place. */
  locate(listener: ListenerPose): void {
    this.mix = SpatialAudio.mix(this.settings, this.position, this.direction, listener);
  }

  /** How loud this place is for the listener, before the voices' own volumes. */
  get loudness(): number {
    const { panned, direct, send } = this.mix;
    return this.volume * Math.max(panned + direct, send * this.reverb);
  }

  /** The node voices play into, made when first needed. */
  open(ctx: BaseAudioContext, outputs: ChannelOutputs): AudioNode {
    this.nodes ??= this.build(ctx, outputs);
    return this.nodes.volume;
  }

  /** Passes on what changed, and gives the nodes back once the last sound and its echoes are over. */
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

  /** Nothing is heard from here any more, not even an echo. */
  get silent(): boolean {
    return !this.nodes && !this.voices.size;
  }

  /** Stops everything at once and gives the nodes back. */
  close(): void {
    for (const voice of this.voices) voice._end();
    this.voices.clear();
    this.free();
  }

  /** Gives the nodes back; the voices go on silently. */
  private free(): void {
    const nodes = this.nodes;
    this.nodes = null;
    this.quietSince = null;
    if (!nodes) return;
    nodes.volume.disconnect();
    nodes.chain.dispose();
    for (const node of [nodes.panned, nodes.panner, nodes.direct, nodes.send]) node.disconnect();
  }

  private get volume(): number {
    return Math.min(2, Math.max(0, this.settings.volume));
  }

  private get reverb(): number {
    return Math.min(1, Math.max(0, this.settings.reverb));
  }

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

  private toBus(nodes: ChannelNodes, outputs: ChannelOutputs): void {
    nodes.bus = this.settings.bus;
    const bus = outputs.bus(nodes.bus);
    nodes.panner.connect(bus);
    nodes.direct.connect(bus);
  }

  /**
   * Puts a panner around the listener, who stays at the origin. Set straight:
   * browsers smooth the direction themselves, and automation costs more.
   */
  private static place(panner: PannerNode, x: number, y: number, z: number): void {
    if (panner.positionX) {
      if (panner.positionX.value !== Math.fround(x)) panner.positionX.value = x;
      if (panner.positionY.value !== Math.fround(y)) panner.positionY.value = y;
      if (panner.positionZ.value !== Math.fround(z)) panner.positionZ.value = z;
    } else (panner as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(x, y, z);
  }
}

