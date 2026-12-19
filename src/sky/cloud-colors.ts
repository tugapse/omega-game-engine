// The colours of the clouds: where the light reaches them, and in their shade.
import { Rgb } from './air';

/** The two colours clouds go between. */
export interface CloudColors { light: Rgb; shade: Rgb }

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const each = (color: (c: number) => number): Rgb => [color(0), color(1), color(2)];

/** Works out the clouds' colours from what is around them. */
export class CloudColoring {
  /**
   * Under a sky of plain colours.
   * @param weather 0 clear, 1 storm.
   */
  static plain(horizon: ArrayLike<number>, sun: ArrayLike<number>, weather: number): CloudColors {
    const light = [0.75, 0.77, 0.8], shade = [0.45, 0.47, 0.5];
    return {
      light: each((c) => mix(mix(1, sun[c], 0.3), mix(horizon[c] * 1.5, light[c], 0.3), weather)),
      shade: each((c) => mix(horizon[c] * 0.8, mix(horizon[c] * 0.8, shade[c], 0.3), weather)),
    };
  }

  /**
   * In an atmosphere: lit by the sun and by the sky, darker the worse the weather.
   * @param sunlight The sun's colour times its strength.
   */
  static lit(horizon: ArrayLike<number>, sunlight: ArrayLike<number>, weather: number): CloudColors {
    return {
      light: each((c) => (sunlight[c] * 0.7 * (1 - 0.85 * weather) + horizon[c] * 0.55) * (1 - 0.3 * weather)),
      shade: each((c) => (sunlight[c] * 0.15 * (1 - 0.85 * weather) + horizon[c] * 0.6) * (1 - 0.55 * weather)),
    };
  }
}
