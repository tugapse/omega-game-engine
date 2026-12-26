import { mat3 } from 'gl-matrix';
import type { Color } from '../core/color';

// Between linear RGB and what the eye's three kinds of cones take (CAT02), by rows.
const TO_CONES = [0.390405, 0.549941, 0.00892632, 0.0708416, 0.963172, 0.00135775, 0.0231082, 0.128021, 0.936245];
/** White (D65) for the cones. */
const WHITE = [0.949237, 1.03542, 1.08728];

/** The numbers the final shader takes from a grading. */
export class ColorBalance {
  /**
   * Moves the white of the picture: a matrix for linear colours.
   * @param temperature Colder (-1) to warmer (1).
   * @param tint Greener (-1) to more magenta (1).
   */
  static matrix(temperature: number, tint: number): mat3 {
    if (!temperature && !tint) return mat3.create();
    const t = temperature / 0.65, x = 0.31271 - t * (t < 0 ? 0.1 : 0.05);
    const y = 2.87 * x - 3 * x * x - 0.27509507 + (tint / 0.65) * 0.05;
    const X = x / y, Z = (1 - x - y) / y;
    const cones = [0.7328 * X + 0.4296 - 0.1624 * Z, -0.7036 * X + 1.6975 + 0.0061 * Z, 0.003 * X + 0.0136 + 0.9834 * Z];
    // gl-matrix keeps columns.
    const to = mat3.transpose(mat3.create(), TO_CONES as unknown as mat3), from = mat3.invert(mat3.create(), to)!;
    const scale = mat3.fromValues(WHITE[0] / cones[0], 0, 0, 0, WHITE[1] / cones[1], 0, 0, 0, WHITE[2] / cones[2]);
    return mat3.multiply(from, from, mat3.multiply(scale, scale, to));
  }

  /** What a zone's colours are multiplied by: the hue alone (a dark colour does not darken), times its level. */
  static zone(color: Color, level: number): [number, number, number] {
    const mean = Math.max((color.r + color.g + color.b) / 3, 1e-3), k = (1 + level) / mean;
    return color.r + color.g + color.b > 0 ? [color.r * k, color.g * k, color.b * k] : [1 + level, 1 + level, 1 + level];
  }
}
