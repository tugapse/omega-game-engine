import { AudioFilter, AudioFilterNodes } from './audio-filter';
import { MixNodes, FilterMix } from './mix';

const MAX_TIME = 2;

/**
 * Repeats the sound, quieter each time.
 * Implements an echo effect by feeding the output of a delay line back into its input.
 */
export class EchoFilter extends AudioFilter {
  /**
   * Creates a new instance of EchoFilter.
   * @returns {EchoFilter} A new EchoFilter instance.
   */
  static instanciate = () => new EchoFilter();
  protected override _className = 'EchoFilter';
  /** Seconds between repeats, up to 2. */
  time = 0.3;
  /** How much of each repeat comes back, 0 to 0.95. */
  feedback = 0.4;
  /** 0 = only the sound, 1 = only its echoes. */
  mix = 0.4;

  /**
   * Calculates the effective loss factor for the feedback loop.
   * @returns {number} The loss factor, clamped between 0 and 0.95.
   */
  private get loss(): number {
    return Math.min(0.95, Math.max(0, this.feedback));
  }

  /**
   * Calculates the total tail time of the echo effect.
   * @returns {number} The total tail time in seconds.
   */
  override get tail(): number {
    // Repeats until one is below a thousandth.
    const repeats = this.loss > 0.01 ? Math.log(0.001) / Math.log(this.loss) : 1;
    return Math.min(20, this.time * (1 + repeats));
  }

  /**
   * Builds the necessary audio nodes for the echo filter.
   * @param {BaseAudioContext} ctx The base audio context.
   * @returns {AudioFilterNodes} The configured audio filter nodes.
   */
  build(ctx: BaseAudioContext): AudioFilterNodes {
    const nodes = FilterMix.create(ctx);
    const delay = ctx.createDelay(MAX_TIME);
    const feedback = ctx.createGain();
    nodes.input.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(nodes.wet);
    return { ...nodes, delay, feedback };
  }

  /**
   * Applies the filter parameters to the audio nodes.
   * @param {AudioFilterNodes} nodes The audio filter nodes to configure.
   */
  apply(nodes: AudioFilterNodes): void {
    const { dry, wet, delay, feedback } = nodes as MixNodes;
    const gains = FilterMix.gains(this.mix);
    this.glide(nodes, dry.gain, gains.dry);
    this.glide(nodes, wet.gain, gains.wet);
    this.glide(nodes, delay.delayTime, Math.min(MAX_TIME, Math.max(0.01, this.time)));
    this.glide(nodes, feedback.gain, this.loss);
  }
}