// The colours of the clouds: where the light reaches them, and in their shade.
import { Smooth } from '../core/smooth';
import { Rgb } from './air';

/** The sun's height (sine) at which the last of its light has left the clouds. */
const NIGHT = -0.1;

/** The full moon's light on the clouds, next to the sun's: far more than it is, as eyes get used to the night. */
const MOONLIGHT = 0.09;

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
   * What lights the clouds: the sun, and once none of its light gets to them the moon.
   * @param sunlight The sun's colour up there times its strength.
   * @returns Towards it, and its light.
   */
  static source(sun: ArrayLike<number>, sunlight: Rgb, moon: ArrayLike<number> | null, moonColor: ArrayLike<number>): { towards: ArrayLike<number>; light: Rgb } {
    if (sun[1] > NIGHT) return { towards: sun, light: sunlight };
    const strength = moon ? MOONLIGHT * Smooth.step(NIGHT, NIGHT * 2, sun[1]) * Smooth.step(0, 0.2, moon[1]) : 0;
    return { towards: moon ?? sun, light: each((c) => moonColor[c] * strength) };
  }

  /**
   * In an atmosphere: the sunlight that gets to them and the light of the sky, less of both the worse the weather.
   * @param sunlight The sun's colour up there times its strength.
   */
  static lit(horizon: ArrayLike<number>, sunlight: ArrayLike<number>, weather: number): CloudColors {
    const dark = Math.max(weather - 0.5, 0) * 2;
    return {
      light: each((c) => sunlight[c] * 0.95 * (1 - 0.8 * dark)),
      shade: each((c) => horizon[c] * 0.5 * (1 - 0.5 * dark)),
    };
  }
}
