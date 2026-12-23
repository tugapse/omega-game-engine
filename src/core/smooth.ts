/** Smooth steps and limits between two values. */
export class Smooth {
  /**
   * From 0 at `a` to 1 at `b`, with no corner at either end. `b` may be under `a`.
   * @param a Where it is 0.
   * @param b Where it is 1.
   * @param x The value.
   */
  static step(a: number, b: number, x: number): number {
    const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
    return t * t * (3 - 2 * t);
  }

  /**
   * Like `step`, but a hard edge when `b` is not over `a`.
   * @param a Where it is 0.
   * @param b Where it is 1.
   * @param x The value.
   */
  static edge(a: number, b: number, x: number): number {
    return b <= a ? (x < a ? 0 : 1) : Smooth.step(a, b, x);
  }

  /**
   * 1 between `lo` and `hi`, fading to 0 on both sides.
   * @param v The value.
   * @param lo The range's start.
   * @param hi The range's end.
   * @param fade How far each side fades.
   */
  static band(v: number, lo: number, hi: number, fade: number): number {
    return Smooth.edge(lo - fade, lo + fade, v) * (1 - Smooth.edge(hi - fade, hi + fade, v));
  }

  /**
   * Keeps a value between 0 and 1.
   * @param v The value.
   */
  static clamp01(v: number): number {
    return Math.min(Math.max(v, 0), 1);
  }

  /**
   * Keeps a value between two others.
   * @param v The value.
   * @param min The lowest it may be (default 0).
   * @param max The highest it may be (default 1).
   */
  static clamp(v: number, min = 0, max = 1): number {
    return Math.min(Math.max(v, min), max);
  }

  /**
   * The value `t` of the way from `a` to `b` (0 is `a`, 1 is `b`).
   */
  static lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  /**
   * The share of the way to go in one frame to follow something at `rate`
   * per second, whatever the frame rate: `value += (target - value) * Smooth.follow(4, dt)`.
   * @param rate How quickly (1/s): about the share covered in the first second's first fraction; higher is quicker.
   * @param dt The frame's seconds.
   */
  static follow(rate: number, dt: number): number {
    return 1 - Math.exp(-rate * dt);
  }

  /**
   * Moves `value` towards `target` by at most `step`, without passing it.
   */
  static towards(value: number, target: number, step: number): number {
    return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
  }
}
