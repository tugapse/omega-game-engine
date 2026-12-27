// The numbers of a particle system: the same for all, between two, or along a curve.

/** How a value is chosen. */
export enum ParticleValueMode {
  /** Always `value`. */
  Constant = 0,
  /** By chance, from `min` to `value`. */
  Range = 1,
  /** `curve` along the time, times `value`. */
  Curve = 2,
  /** By chance, between `curveMin` and `curve` along the time, times `value`. */
  CurveRange = 3,
}

/** A point of a curve: x and y, with x from 0 to 1 and rising. Lines between them are straight. */
export type ParticleCurvePoint = [number, number];

/** A number of a particle system. Which fields count depends on the mode. */
export interface ParticleValue {
  mode: ParticleValueMode;
  value: number;
  min: number;
  curve: ParticleCurvePoint[];
  curveMin: ParticleCurvePoint[];
}

/** Making and reading the numbers of particle systems. */
export class ParticleValues {
  static constant(value: number): ParticleValue {
    return { mode: ParticleValueMode.Constant, value, min: value, curve: [[0, 1], [1, 1]], curveMin: [[0, 0], [1, 0]] };
  }

  static range(min: number, max: number): ParticleValue {
    return { ...ParticleValues.constant(max), mode: ParticleValueMode.Range, min };
  }

  /** @param scale What a height of 1 in the curve is worth. */
  static curve(curve: ParticleCurvePoint[], scale = 1): ParticleValue {
    return { ...ParticleValues.constant(scale), mode: ParticleValueMode.Curve, curve };
  }

  /**
   * The number at a time.
   * @param time 0 to 1, for the curves.
   * @param chance 0 to 1, for the modes that choose by chance.
   */
  static at(v: ParticleValue, time: number, chance: number): number {
    switch (v.mode) {
      case ParticleValueMode.Range: return v.min + (v.value - v.min) * chance;
      case ParticleValueMode.Curve: return ParticleValues.height(v.curve, time) * v.value;
      case ParticleValueMode.CurveRange: {
        const low = ParticleValues.height(v.curveMin, time);
        return (low + (ParticleValues.height(v.curve, time) - low) * chance) * v.value;
      }
      default: return v.value;
    }
  }

  /** The most the number can be, away from 0. */
  static reach(v: ParticleValue): number {
    const tallest = (points: ParticleCurvePoint[]) => points.reduce((most, p) => Math.max(most, Math.abs(p[1])), 0);
    switch (v.mode) {
      case ParticleValueMode.Range: return Math.max(Math.abs(v.min), Math.abs(v.value));
      case ParticleValueMode.Curve: return tallest(v.curve) * Math.abs(v.value);
      case ParticleValueMode.CurveRange: return Math.max(tallest(v.curve), tallest(v.curveMin)) * Math.abs(v.value);
      default: return Math.abs(v.value);
    }
  }

  /** A curve's height. Before its first point and after its last one it stays level. */
  static height(curve: readonly ParticleCurvePoint[], x: number): number {
    const n = curve.length;
    if (!n) return 0;
    if (x <= curve[0][0]) return curve[0][1];
    for (let i = 1; i < n; i++) {
      const b = curve[i];
      if (x > b[0]) continue;
      const a = curve[i - 1], wide = b[0] - a[0];
      return wide > 0 ? a[1] + ((b[1] - a[1]) * (x - a[0])) / wide : b[1];
    }
    return curve[n - 1][1];
  }
}
