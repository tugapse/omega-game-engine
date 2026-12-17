/** Seconds a parameter takes to get most of the way to a new value: fast, and without clicks. */
const GLIDE = 0.015;

/** A parameter written every frame: only changes reach the audio thread, and the first value is set at once. */
export class SmoothParam {
  private last: number | null = null;

  /** @param start A value to set now and glide from; without it the first `set` is at once. */
  constructor(private readonly param: AudioParam, private readonly ctx: BaseAudioContext, start?: number) {
    if (start !== undefined) this.set(start);
  }

  set(value: number): void {
    if (this.last !== null && Math.abs(value - this.last) < 1e-4) return;
    SmoothParam.glide(this.param, value, this.ctx.currentTime, this.last === null);
    this.last = value;
  }

  /**
   * Moves an audio parameter to a value without a click.
   * @param param The parameter.
   * @param value Where it goes.
   * @param now The context's time.
   * @param jump True to set it at once (a node that is not heard yet).
   */
  static glide(param: AudioParam, value: number, now: number, jump = false): void {
    if (!Number.isFinite(value)) return;
    if (jump) param.setValueAtTime(value, now);
    else param.setTargetAtTime(value, now, GLIDE);
  }
}
