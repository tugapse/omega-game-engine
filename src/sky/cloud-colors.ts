// The colours of the clouds: where the light reaches them, and in their shade.
import { Smooth } from '../core/smooth';
import { Rgb } from './air';

/** The sun's height (sine) at which the last of its light has left the clouds. */
const NIGHT = -0.1;

/** The full moon's light on the clouds, next to the sun's: far more than it is, as eyes get used to the night. */
const MOONLIGHT = 0.09;

/**
 * @interface CloudColors
 * @description Defines the light and shade components for cloud coloring.
 */
export interface CloudColors { light: Rgb; shade: Rgb }

/**
 * @description Mixes two scalar values using linear interpolation.
 * @param a The starting value.
 * @param b The ending value.
 * @param t The interpolation factor (0 to 1).
 * @returns The interpolated value.
 */
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * @description Applies a color function across the Rgb components.
 * @param color A function that takes a component index (0, 1, or 2) and returns the color value.
 * @returns An Rgb object containing the calculated color components.
 */
const each = (color: (c: number) => number): Rgb => [color(0), color(1), color(2)];

/**
 * @class CloudColoring
 * @description Provides static methods to calculate the colors of clouds based on environmental factors like the sky, sun, and weather.
 */
export class CloudColoring {
  /**
   * @static
   * @description Calculates cloud colors for a sky with plain, uniform colors.
   * @param horizon An array-like structure representing the horizon colors.
   * @param sun An array-like structure representing the sun's color/intensity.
   * @param weather A number indicating the weather condition (0 for clear, 1 for storm).
   * @returns A CloudColors object containing the calculated light and shade.
   */
  static plain(horizon: ArrayLike<number>, sun: ArrayLike<number>, weather: number): CloudColors {
    const light = [0.75, 0.77, 0.8], shade = [0.45, 0.47, 0.5];
    return {
      light: each((c) => mix(mix(1, sun[c], 0.3), mix(horizon[c] * 1.5, light[c], 0.3), weather)),
      shade: each((c) => mix(horizon[c] * 0.8, mix(horizon[c] * 0.8, shade[c], 0.3), weather)),
    };
  }

  /**
   * @static
   * @description Determines the light source for the clouds, prioritizing the sun, and falling back to the moon if the sun is below the horizon.
   * @param sun The sun's color/intensity data.
   * @param sunlight The sun's color multiplied by its strength.
   * @param moon Optional moon data (color/intensity).
   * @param moonColor The moon's color data.
   * @returns An object containing the 'towards' direction color and the calculated 'light' Rgb.
   */
  static source(sun: ArrayLike<number>, sunlight: Rgb, moon: ArrayLike<number> | null, moonColor: ArrayLike<number>): { towards: ArrayLike<number>; light: Rgb } {
    if (sun[1] > NIGHT) return { towards: sun, light: sunlight };
    const strength = moon ? MOONLIGHT * Smooth.step(NIGHT, NIGHT * 2, sun[1]) * Smooth.step(0, 0.2, moon[1]) : 0;
    return { towards: moon ?? sun, light: each((c) => moonColor[c] * strength) };
  }

  /**
   * @static
   * @description Calculates cloud colors when the atmosphere is considered, factoring in sunlight and weather attenuation.
   * @param horizon An array-like structure representing the horizon colors.
   * @param sunlight An array-like structure representing the sun's color/intensity.
   * @param weather A number indicating the weather condition.
   * @returns A CloudColors object containing the calculated light and shade.
   */
  static lit(horizon: ArrayLike<number>, sunlight: ArrayLike<number>, weather: number): CloudColors {
    const dark = Math.max(weather - 0.5, 0) * 2;
    return {
      light: each((c) => sunlight[c] * 0.95 * (1 - 0.8 * dark)),
      shade: each((c) => horizon[c] * 0.5 * (1 - 0.5 * dark)),
    };
  }
}