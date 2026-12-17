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
}
