// Colours along a time, as plain numbers: five a stop (position 0 to 1, then
// red, green, blue and alpha, in sRGB). The shader graph's gradients are the same.

/** Colours the table of a gradient has. */
const STEPS = 64;

export class ColorGradient {
  /** The colours of a table made by `table`. */
  static readonly STEPS = STEPS;

  /**
   * Writes the gradient into a table of `STEPS` RGBA colours, which reads faster for many particles.
   * @param stops The gradient, with its stops in order.
   */
  static table(stops: readonly number[], out: Float32Array = new Float32Array(STEPS * 4)): Float32Array {
    const count = Math.floor(stops.length / 5);
    if (!count) return out.fill(1);
    let next = 0;
    for (let i = 0; i < STEPS; i++) {
      const t = i / (STEPS - 1);
      while (next < count && stops[next * 5] <= t) next++;
      const a = Math.max(next - 1, 0) * 5, b = Math.min(next, count - 1) * 5, wide = stops[b] - stops[a];
      const k = wide > 0 ? Math.min(Math.max((t - stops[a]) / wide, 0), 1) : 0;
      for (let c = 0; c < 4; c++) out[i * 4 + c] = stops[a + 1 + c] + (stops[b + 1 + c] - stops[a + 1 + c]) * k;
    }
    return out;
  }
}
