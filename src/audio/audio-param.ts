/** Seconds a parameter takes to get most of the way to a new value: fast, and without clicks. */
const GLIDE = 0.015;

/**
 * A parameter written every frame: only changes reach the audio thread, and the first value is set at once.
 * @class
 */
export class SmoothParam {
  private last: number | null = null;

  /**
   * Creates an instance of SmoothParam.
   * @param {AudioParam} param The audio parameter to control.
   * @param {BaseAudioContext} ctx The base audio context.
   * @param {number} [start] A value to set now and glide from; without it the first `set` is at once.
   */
  constructor(private readonly param: AudioParam, private readonly ctx: BaseAudioContext, start?: number) {
    if (start !== undefined) this.set(start);
  }

  /**
   * Sets the parameter value, applying a glide if a previous value exists and the change is significant.
   * @param {number} value The target value for the parameter.
   */
  set(value: number): void {
    if (this.last !== null && Math.abs(value - this.last) < 1e-4) return;
    SmoothParam.glide(this.param, value, this.ctx.currentTime, this.last === null);
    this.last = value;
  }

  /**
   * Moves an audio parameter to a value without a click.
   * @static
   * @param {AudioParam} param The parameter.
   * @param {number} value Where it goes.
   * @param {number} now The context's time.
   * @param {boolean} [jump=false] True to set it at once (a node that is not heard yet).
   */
  static glide(param: AudioParam, value: number, now: number, jump = false): void {
    if (!Number.isFinite(value)) return;
    if (jump) param.setValueAtTime(value, now);
    else param.setTargetAtTime(value, now, GLIDE);
  }
}