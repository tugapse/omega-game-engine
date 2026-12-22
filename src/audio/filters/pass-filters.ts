import { AudioFilter, AudioFilterNodes } from './audio-filter';

/**
 * @class PassFilter
 * @abstract
 * @description Abstract base class for audio filters that pass frequencies through a biquad node.
 * It defines the common structure for setting up the filter node and applying frequency/Q adjustments.
 */
abstract class PassFilter extends AudioFilter {
  /**
   * @abstract
   * @returns {BiquadFilterType} The type of the biquad filter (e.g., 'lowpass', 'highpass').
   */
  protected abstract get passType(): BiquadFilterType;
  /** In hertz. The default center frequency for the filter. */
  frequency = 1000;

  /**
   * Builds the necessary audio filter nodes.
   * @param {BaseAudioContext} ctx The base audio context to create nodes from.
   * @returns {AudioFilterNodes} An object containing the input and output nodes of the filter.
   */
  build(ctx: BaseAudioContext): AudioFilterNodes {
    const node = ctx.createBiquadFilter();
    node.type = this.passType;
    return { input: node, output: node };
  }

  /**
   * Applies the frequency and Q (resonance) settings to the biquad filter node.
   * @param {AudioFilterNodes} nodes The nodes associated with the filter.
   * @param {number} q The quality factor (resonance) to apply.
   */
  protected applyPass(nodes: AudioFilterNodes, q: number): void {
    const node = nodes.input as BiquadFilterNode;
    this.glide(nodes, node.frequency, PassFilter.audible(this.frequency));
    this.glide(nodes, node.Q, q);
  }

  /**
   * Calculates a safe audible frequency range.
   * @param {number} hz The input frequency in Hertz.
   * @returns {number} The clamped frequency value.
   */
  static audible(hz: number) {
    return Math.min(20000, Math.max(10, hz));
  }
}

/**
 * @class LowPassFilter
 * @extends PassFilter
 * @description Filters out high frequencies, simulating sounds muffled by barriers or water.
 */
export class LowPassFilter extends PassFilter {
  /**
   * Creates a new instance of LowPassFilter.
   * @returns {LowPassFilter} A new LowPassFilter instance.
   */
  static instanciate = () => new LowPassFilter();
  protected override _className = 'LowPassFilter';
  protected get passType(): BiquadFilterType {
    return 'lowpass';
  }
  /** Emphasis at the frequency, in decibels. */
  resonance = 0;
  /**
   * Applies the low-pass filtering effect.
   * @param {AudioFilterNodes} nodes The nodes associated with the filter.
   */
  apply(nodes: AudioFilterNodes): void {
    this.applyPass(nodes, this.resonance);
  }
}

/**
 * @class HighPassFilter
 * @extends PassFilter
 * @description Filters out low frequencies, simulating sounds from small speakers.
 */
export class HighPassFilter extends PassFilter {
  /**
   * Creates a new instance of HighPassFilter.
   * @returns {HighPassFilter} A new HighPassFilter instance.
   */
  static instanciate = () => new HighPassFilter();
  protected override _className = 'HighPassFilter';
  protected get passType(): BiquadFilterType {
    return 'highpass';
  }
  /** Emphasis at the frequency, in decibels. */
  resonance = 0;
  /**
   * Applies the high-pass filtering effect.
   * @param {AudioFilterNodes} nodes The nodes associated with the filter.
   */
  apply(nodes: AudioFilterNodes): void {
    this.applyPass(nodes, this.resonance);
  }
}

/**
 * @class BandPassFilter
 * @extends PassFilter
 * @description Filters to allow only a specific range of frequencies, simulating effects like a telephone or intercom.
 */
export class BandPassFilter extends PassFilter {
  /**
   * Creates a new instance of BandPassFilter.
   * @returns {BandPassFilter} A new BandPassFilter instance.
   */
  static instanciate = () => new BandPassFilter();
  protected override _className = 'BandPassFilter';
  protected get passType(): BiquadFilterType {
    return 'bandpass';
  }
  /** How wide a range passes, in octaves. */
  width = 2;
  /**
   * Applies the band-pass filtering effect, calculating Q based on the defined width.
   * @param {AudioFilterNodes} nodes The nodes associated with the filter.
   */
  apply(nodes: AudioFilterNodes): void {
    const ratio = Math.pow(2, Math.min(8, Math.max(0.05, this.width)));
    this.applyPass(nodes, Math.sqrt(ratio) / (ratio - 1));
  }
}