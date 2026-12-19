// The sky the fog takes its colour from, when it has an atmosphere: far things
// then go into the colour of the sky behind them, whichever way they are.
import { SceneFog } from '../core/scene-fog';
import { Rgb } from './air';

/**
 * The texture units the atmosphere's pictures are kept in while the scene is
 * drawn. They are an array, which a program cannot have in the same unit as a
 * plain texture: what reads the scene's copy (water) has that in the first.
 */
export const FOG_SKY_UNITS = { common: 12, sceneReaders: 10 } as const;

/** What the shaders' `airLight` needs besides the pictures. */
export interface FogSky {
  /** Towards the sun. */
  sun: ArrayLike<number>;
  /** The air's colour times its brightness. */
  tint: Rgb;
  night: Rgb;
}

const skies = new WeakMap<SceneFog, FogSky>();

/** The sky of each scene's fog, as of the view being drawn. */
export class FogSkies {
  /** The sky a fog takes its colour from, or null when it has its own. */
  static of(fog: SceneFog): FogSky | null {
    return fog.colorFromSky ? (skies.get(fog) ?? null) : null;
  }

  static set(fog: SceneFog, sky: FogSky | null): void {
    if (sky) skies.set(fog, sky);
    else skies.delete(fog);
  }
}
