import { AudioFilter, AudioFilterNodes } from './audio-filter';
import { MixNodes, FilterMix } from './mix';
import { ReverbImpulse } from '../impulse';

/**
 * Puts the sound in a room of its own. It costs a convolution per emitter: for
 * many emitters in one place use their `reverb` send, which they share.
 * @extends AudioFilter
 */
export class ReverbFilter extends AudioFilter {
  /**
   * Creates a new instance of ReverbFilter.
   * @returns {ReverbFilter} A new ReverbFilter instance.
   */
  static instanciate = () => new ReverbFilter();
  protected override _className = 'ReverbFilter';
  /** Seconds until the room is silent, up to 10. */
  duration = 2;
  /** How early it fades: 1 = evenly, higher = sooner. */
  decay = 2;
  /** 0 = only the sound, 1 = only the room. */
  mix = 0.4;

  /**
   * Gets the effective tail duration of the reverb.
   * @returns {number} The calculated tail duration, clamped between 0 and 10.
   */
  override get tail(): number {
    return Math.min(10, Math.max(0, this.duration));
  }

  /**
   * Builds the necessary audio filter nodes for the reverb effect.
   * @param {BaseAudioContext} ctx The base audio context.
   * @returns {AudioFilterNodes} The configured audio filter nodes.
   */
  build(ctx: BaseAudioContext): AudioFilterNodes {
    const nodes = FilterMix.create(ctx);
    return { ...nodes, room: null, ctx };
  }

  /**
   * Applies the reverb effect to the input audio stream.
   * @param {AudioFilterNodes} nodes The audio filter nodes, including input, dry, wet, and room.
   */
  apply(nodes: AudioFilterNodes): void {
    const { input, dry, wet, room, ctx } = nodes as MixNodes;
    const gains = FilterMix.gains(this.mix);
    this.glide(nodes, dry.gain, gains.dry);
    this.glide(nodes, wet.gain, gains.wet);
    const impulse = ReverbImpulse.create(ctx, this.duration, this.decay);
    if (room?.buffer === impulse) return;
    // A convolver takes its buffer only once, so another room is another node.
    if (room) {
      input.disconnect(room);
      room.disconnect();
    }
    const next: ConvolverNode = ctx.createConvolver();
    next.buffer = impulse;
    input.connect(next);
    next.connect(wet);
    nodes['room'] = next;
  }
}