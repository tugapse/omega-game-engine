import { AudioFilterNodes } from './audio-filter';

/**
 * @interface MixNodes
 * @description Extends AudioFilterNodes to include specific gain nodes for dry and wet signals.
 */
export interface MixNodes extends AudioFilterNodes {
  dry: GainNode;
  wet: GainNode;
}

/**
 * @class FilterMix
 * @description Provides static utility methods for splitting an audio filter into dry and wet signal paths.
 */
export class FilterMix {
  /**
   * @static
   * @param {BaseAudioContext} ctx The audio context to create the nodes within.
   * @returns {MixNodes} An object containing the input, output, dry, and wet gain nodes.
   * @description Splits an input signal into a dry path and a wet path, connecting the effect signal to the wet path.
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

  /**
   * @static
   * @param {number} mix The mix value, expected to be between 0 and 1.
   * @returns {{ dry: number; wet: number }} An object containing the calculated dry and wet gain multipliers.
   * @description Calculates the dry and wet gain values such that the perceived loudness remains constant across the mix range.
   */
  static gains(mix: number): { dry: number; wet: number } {
    const angle = (Math.min(1, Math.max(0, mix)) * Math.PI) / 2;
    return { dry: Math.cos(angle), wet: Math.sin(angle) };
  }
}