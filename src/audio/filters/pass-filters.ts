import { AudioFilter, AudioFilterNodes } from './audio-filter';

/** What the three pass filters share: one biquad node. */
abstract class PassFilter extends AudioFilter {
  protected abstract get passType(): BiquadFilterType;
  /** In hertz. */
  frequency = 1000;

  build(ctx: BaseAudioContext): AudioFilterNodes {
    const node = ctx.createBiquadFilter();
    node.type = this.passType;
    return { input: node, output: node };
  }

  protected applyPass(nodes: AudioFilterNodes, q: number): void {
    const node = nodes.input as BiquadFilterNode;
    this.glide(nodes, node.frequency, PassFilter.audible(this.frequency));
    this.glide(nodes, node.Q, q);
  }

  static audible(hz: number) {
    return Math.min(20000, Math.max(10, hz));
  }
}

/** Takes the highs away: behind a wall, under water. */
export class LowPassFilter extends PassFilter {
  static instanciate = () => new LowPassFilter();
  protected override _className = 'LowPassFilter';
  protected get passType(): BiquadFilterType {
    return 'lowpass';
  }
  /** Emphasis at the frequency, in decibels. */
  resonance = 0;
  apply(nodes: AudioFilterNodes): void {
    this.applyPass(nodes, this.resonance);
  }
}

/** Takes the lows away: a small speaker. */
export class HighPassFilter extends PassFilter {
  static instanciate = () => new HighPassFilter();
  protected override _className = 'HighPassFilter';
  protected get passType(): BiquadFilterType {
    return 'highpass';
  }
  /** Emphasis at the frequency, in decibels. */
  resonance = 0;
  apply(nodes: AudioFilterNodes): void {
    this.applyPass(nodes, this.resonance);
  }
}

/** Keeps only what is around a frequency: a telephone, an intercom. */
export class BandPassFilter extends PassFilter {
  static instanciate = () => new BandPassFilter();
  protected override _className = 'BandPassFilter';
  protected get passType(): BiquadFilterType {
    return 'bandpass';
  }
  /** How wide a range passes, in octaves. */
  width = 2;
  apply(nodes: AudioFilterNodes): void {
    const ratio = Math.pow(2, Math.min(8, Math.max(0.05, this.width)));
    this.applyPass(nodes, Math.sqrt(ratio) / (ratio - 1));
  }
}
