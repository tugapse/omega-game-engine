import { AudioFilter, AudioFilterNodes } from './audio-filter';

/** Samples of the curve that bends the wave. */
const CURVE = 1024;

/** A wave this high keeps its height: crushing pulls everything else towards the top, which is louder. */
const KEPT_LEVEL = 0.2;

/**
 * Crushes the wave: a broken megaphone, an overdriven radio.
 * Implements a distortion effect by shaping the audio waveform.
 * @extends AudioFilter
 */
export class DistortionFilter extends AudioFilter {
  /**
   * Creates a new instance of DistortionFilter.
   * @returns {DistortionFilter} A new DistortionFilter instance.
   */
  static instanciate = () => new DistortionFilter();
  protected override _className = 'DistortionFilter';
  /** 0 = clean, 1 = crushed. */
  amount = 0.3;

  /**
   * Builds the necessary audio nodes for the filter.
   * @param {BaseAudioContext} ctx The base audio context.
   * @returns {AudioFilterNodes} The configured audio filter nodes.
   */
  build(ctx: BaseAudioContext): AudioFilterNodes {
    return { input: ctx.createGain(), output: ctx.createGain(), shaper: null, amount: -1, ctx };
  }

  /**
   * Applies the distortion effect by configuring the wave shaper.
   * This method only rebuilds the shaper if the 'amount' has changed.
   * @param {AudioFilterNodes} nodes The current set of audio filter nodes.
   */
  apply(nodes: AudioFilterNodes): void {
    if (nodes['amount'] !== this.amount) {
      // A shaper takes its curve only once, so another amount is another node.
      const shaper: WaveShaperNode = nodes['ctx'].createWaveShaper();
      shaper.oversample = '2x';
      shaper.curve = DistortionFilter.curveFor(this.amount);
      nodes.input.disconnect();
      nodes['shaper']?.disconnect();
      nodes.input.connect(shaper);
      shaper.connect(nodes.output);
      nodes['shaper'] = shaper;
      nodes['amount'] = this.amount;
    }
  }

  /**
   * The wave-bending curve for an amount from 0 (a straight line) to 1.
   * @param {number} amount The distortion amount (0 to 1).
   * @returns {Float32Array<ArrayBuffer>} The calculated waveform curve data.
   */
  static curveFor(amount: number): Float32Array<ArrayBuffer> {
    const drive = Math.min(1, Math.max(0, amount)) * 40;
    const curve = new Float32Array(CURVE);
    const bend = (x: number) => (drive > 0 ? Math.tanh(x * drive) : x);
    const scale = KEPT_LEVEL / bend(KEPT_LEVEL);
    for (let i = 0; i < CURVE; i++) curve[i] = bend((i / (CURVE - 1)) * 2 - 1) * scale;
    return curve;
  }
}