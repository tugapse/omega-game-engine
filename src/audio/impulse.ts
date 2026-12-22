/** Impulses already made, by context rate and shape: several reverbs share one. */
const made = new Map<string, AudioBuffer>();
const KEPT = 16;

/**
 * The impulse a reverb answers with.
 * Manages the creation and caching of synthetic impulse responses for audio convolution.
 */
export class ReverbImpulse {
  /**
   * A synthetic room: stereo noise that fades out, for a ConvolverNode.
   *
   * @param ctx The audio context in which the impulse is created.
   * @param duration Seconds until silence. The effective duration is clamped between 0.05 and 10 seconds.
   * @param decay How early the impulse fades. Higher values result in a faster decay.
   * @returns {AudioBuffer} The generated impulse response buffer.
   */
  static create(ctx: BaseAudioContext, duration: number, decay: number): AudioBuffer {
    const seconds = Math.min(10, Math.max(0.05, duration));
    const key = `${ctx.sampleRate}|${seconds.toFixed(2)}|${decay.toFixed(2)}`;
    const known = made.get(key);
    if (known) return known;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
    if (made.size >= KEPT) made.delete(made.keys().next().value!);
    made.set(key, buffer);
    return buffer;
  }
}