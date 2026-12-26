// What the full-screen effects of a camera look like: the values of each effect,
// the ones that change nothing, and how two looks mix.
import { Color } from '../core/color';

/** Light that spills around what is brighter than the rest. */
export interface BloomLook {
  /** How much light is added; 0 for none. */
  intensity: number;
  /** How bright (linear light, 1 is white) something has to be to spill. */
  threshold: number;
  /** How gently it starts around the threshold, 0 to 1. */
  softness: number;
  /** How far it spreads, 0 to 1. */
  scatter: number;
  tint: Color;
}

/** The colours of the whole picture. */
export interface GradingLook {
  /** Brighter or darker, in stops: 1 is twice the light, -1 half. */
  exposure: number;
  /** Colder (-1) to warmer (1). */
  temperature: number;
  /** Greener (-1) to more magenta (1). */
  tint: number;
  /** 0 grey, 1 as it is, 2 twice as vivid. */
  saturation: number;
  /** 1 as it is, around mid grey. */
  contrast: number;
  /** The hue the dark parts turn to (white: none), and how much brighter they are (-1 to 1). */
  shadows: Color;
  shadowsLevel: number;
  /** The same for what is neither dark nor bright. */
  midtones: Color;
  midtonesLevel: number;
  /** The same for the bright parts. */
  highlights: Color;
  highlightsLevel: number;
}

/** Darker towards the corners. */
export interface VignetteLook {
  intensity: number;
  /** How gently it fades in, 0 to 1. */
  smoothness: number;
  /** 0 follows the shape of the screen, 1 is a circle. */
  roundness: number;
  color: Color;
}

/** Colours that come apart towards the edges, as through a cheap lens. */
export interface AberrationLook {
  intensity: number;
}

/** The noise of a film. */
export interface GrainLook {
  intensity: number;
  /** The side of a grain (pixels). */
  size: number;
}

/** Every effect of a camera. */
export interface PostLook {
  bloom: BloomLook;
  grading: GradingLook;
  vignette: VignetteLook;
  aberration: AberrationLook;
  grain: GrainLook;
}

export type PostEffectName = keyof PostLook;
type Values = Record<string, number | Color>;

/** Every effect's name, in the order they are listed. */
export const POST_EFFECTS: readonly PostEffectName[] = ['bloom', 'grading', 'vignette', 'aberration', 'grain'];

/** The value that is how strong the effect is: at 0 its others do not matter. Grading has none. */
const STRENGTH: Partial<Record<PostEffectName, string>> = {
  bloom: 'intensity', vignette: 'intensity', aberration: 'intensity', grain: 'intensity',
};

/** Makes looks and mixes them. */
export class PostLooks {
  /** A look that changes nothing. */
  static neutral(): PostLook {
    return {
      bloom: { intensity: 0, threshold: 0.9, softness: 0.5, scatter: 0.7, tint: new Color() },
      grading: {
        exposure: 0, temperature: 0, tint: 0, saturation: 1, contrast: 1,
        shadows: new Color(), shadowsLevel: 0, midtones: new Color(), midtonesLevel: 0, highlights: new Color(), highlightsLevel: 0,
      },
      vignette: { intensity: 0, smoothness: 0.4, roundness: 0, color: new Color(0, 0, 0) },
      aberration: { intensity: 0 },
      grain: { intensity: 0, size: 1.5 },
    };
  }

  /**
   * Moves one effect of a look towards other values.
   * @param look The look, changed in place.
   * @param name The effect.
   * @param to What it goes towards.
   * @param weight How far, 0 to 1.
   */
  static mix(look: PostLook, name: PostEffectName, to: object, weight: number): void {
    const from = look[name] as unknown as Values, target = to as Values, key = STRENGTH[name];
    const starts = !!key && from[key] === 0, ends = !!key && target[key] === 0;
    for (const field of Object.keys(from)) {
      // Only the strength grows from nothing or fades to it: the rest would pass through values nobody chose.
      const part = field === key ? weight : starts ? 1 : ends ? 0 : weight;
      const a = from[field], b = target[field];
      if (a instanceof Color && b instanceof Color) from[field] = Color.lerp(a, b, part);
      else if (typeof a === 'number' && typeof b === 'number') from[field] = part === 1 ? b : a + (b - a) * part;
    }
  }
}
