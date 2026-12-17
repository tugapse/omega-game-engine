import { AudioFilterNodes } from './audio-filter';

/** Dry and wet ways around an effect, for filters with a `mix`. */
export interface MixNodes extends AudioFilterNodes {
  dry: GainNode;
  wet: GainNode;
}

/** Splits a filter into its dry and wet sides. */
export class FilterMix {
  /**
   * An input split into a dry way and a wet one; connect the effect from `input` to `wet`.
   * @param ctx The context.
   */
  static create(ctx: BaseAudioContext): MixNodes {
    const input = ctx.createGain();
    const output = ctx.createGain();
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    input.connect(dry);
    dry.connect(output);
    wet.connect(output);
    return { input, output, dry, wet };
  }

  /** Gains of the dry and wet ways for a mix from 0 to 1, with the same loudness along it. */
  static gains(mix: number): { dry: number; wet: number } {
    const angle = (Math.min(1, Math.max(0, mix)) * Math.PI) / 2;
    return { dry: Math.cos(angle), wet: Math.sin(angle) };
  }
}

