// The sky the fog takes its colour from, when it has an atmosphere: far things
// then go into the colour of the sky behind them, whichever way they are.
import { SceneFog } from '../core/scene-fog';
import { Rgb } from './air';

/**
 * The texture units the atmosphere's pictures are kept in while the scene is
 * drawn. They are an array, which a program cannot have in the same unit as a
 * plain texture: what reads the scene's copy (water) has that in the first.
 * @type {const}
 */
export const FOG_SKY_UNITS = { common: 12, sceneReaders: 10 } as const;

/**
 * Defines the necessary data structure for the shaders to calculate the sky appearance.
 * @interface
 */
export interface FogSky {
  /** Towards the sun. */
  sun: ArrayLike<number>;
  /** The air's colour times its brightness. */
  tint: Rgb;
  /** The colour used during nighttime rendering. */
  night: Rgb;
}

/**
 * A weak map used to store the calculated sky data for each SceneFog instance.
 * @type {WeakMap<SceneFog, FogSky>}
 */
const skies = new WeakMap<SceneFog, FogSky>();

/**
 * Manages the sky data associated with a specific SceneFog instance.
 * This class provides static methods to retrieve or set the sky information.
 * @class
 */
export class FogSkies {
  /**
   * Retrieves the pre-calculated sky data for a given fog instance, if the fog
   * is configured to derive its color from the sky.
   * @static
   * @param {SceneFog} fog The fog instance to query.
   * @returns {FogSky | null} The associated FogSky object, or null if not set or if the fog does not use the sky.
   */
  static of(fog: SceneFog): FogSky | null {
    return fog.colorFromSky ? (skies.get(fog) ?? null) : null;
  }

  /**
   * Sets or clears the sky data associated with a specific fog instance.
   * @static
   * @param {SceneFog} fog The fog instance to modify.
   * @param {FogSky | null} sky The FogSky object to set, or null to remove the association.
   */
  static set(fog: SceneFog, sky: FogSky | null): void {
    if (sky) skies.set(fog, sky);
    else skies.delete(fog);
  }
}