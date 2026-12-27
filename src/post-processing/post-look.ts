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

/** The shade in corners, creases and where things touch. */
export interface OcclusionLook {
  /** How dark it gets; 0 for none, 1 as it would be. */
  intensity: number;
  /** How far apart two surfaces still shade each other (m). */
  radius: number;
}

/** Sharp at a distance and blurred before and beyond it, as through a camera's lens. */
export interface DepthOfFieldLook {
  /** How blurred it gets, 0 to 1. */
  intensity: number;
  /** Where it is sharp (m from the camera). */
  distance: number;
  /** How deep the sharp part is, half of it before `distance` and half beyond (m). */
  range: number;
}

/** Eyes that get used to the light: a dark place brightens little by little, a bright one darkens. */
export interface AutoExposureLook {
  /** How much of it counts, 0 to 1. */
  intensity: number;
  /** The most it darkens a bright view, in stops. */
  darken: number;
  /** The most it brightens a dark view, in stops. */
  brighten: number;
  /** How quickly it adapts: 1 takes about a second. */
  speed: number;
}

/** Colours changed by a table: a picture of what each one turns into. */
export interface ColorTableLook {
  /** The table's image: a strip of N squares of N by N pixels, as Unity and Unreal use. */
  texture: string;
  intensity: number;
}

/** Every effect a volume can have. */
export interface PostEffects {
  occlusion: OcclusionLook;
  depthOfField: DepthOfFieldLook;
  autoExposure: AutoExposureLook;
  bloom: BloomLook;
  grading: GradingLook;
  vignette: VignetteLook;
  aberration: AberrationLook;
  grain: GrainLook;
  colorTable: ColorTableLook;
}

/** What the volumes of a scene give one camera. */
export interface PostLook extends Omit<PostEffects, 'colorTable'> {
  /** The tables that count, each with its part: two of them between one place and another. */
  colorTables: ColorTableLook[];
}

export type PostEffectName = keyof PostEffects;
type Values = Record<string, number | string | Color>;

/** Every effect's name, in the order they are listed. */
export const POST_EFFECTS: readonly PostEffectName[] = [
  'occlusion', 'depthOfField', 'autoExposure', 'bloom', 'grading', 'colorTable', 'vignette', 'aberration', 'grain',
];

/** The value that is how strong an effect is: at 0 its others do not matter. Grading has none. */
const STRENGTH = 'intensity';
/** How many tables the last shader takes. */
const MOST_TABLES = 2;

/** Makes looks and mixes them. */
export class PostLooks {
  /** A look that changes nothing. */
  static neutral(): PostLook {
    const { colorTable, ...effects } = PostLooks.effects();
    return { ...effects, colorTables: [] };
  }

  /** Every effect with the values it starts from, which change nothing. */
  static effects(): PostEffects {
    return {
      occlusion: { intensity: 0, radius: 0.5 },
      depthOfField: { intensity: 0, distance: 10, range: 4 },
      autoExposure: { intensity: 0, darken: 2, brighten: 2, speed: 1 },
      bloom: { intensity: 0, threshold: 0.9, softness: 0.5, scatter: 0.7, tint: new Color() },
      grading: {
        exposure: 0, temperature: 0, tint: 0, saturation: 1, contrast: 1,
        shadows: new Color(), shadowsLevel: 0, midtones: new Color(), midtonesLevel: 0, highlights: new Color(), highlightsLevel: 0,
      },
      vignette: { intensity: 0, smoothness: 0.4, roundness: 0, color: new Color(0, 0, 0) },
      aberration: { intensity: 0 },
      grain: { intensity: 0, size: 1.5 },
      colorTable: { texture: '', intensity: 0 },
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
    if (name === 'colorTable') return PostLooks.mixTable(look.colorTables, to as ColorTableLook, weight);
    const from = look[name] as unknown as Values, target = to as Values;
    const starts = from[STRENGTH] === 0, ends = target[STRENGTH] === 0;
    for (const field of Object.keys(from)) {
      // Only the strength grows from nothing or fades to it: the rest would pass through values nobody chose.
      const part = field === STRENGTH ? weight : starts ? 1 : ends ? 0 : weight;
      const a = from[field], b = target[field];
      if (a instanceof Color && b instanceof Color) from[field] = Color.lerp(a, b, part);
      else if (typeof a === 'number' && typeof b === 'number') from[field] = part === 1 ? b : a + (b - a) * part;
    }
  }

  /** Two pictures have nothing between them: both are shown, one less as the other shows more. */
  private static mixTable(tables: ColorTableLook[], to: ColorTableLook, weight: number): void {
    for (const table of tables) table.intensity *= 1 - weight;
    const same = tables.find((table) => table.texture === to.texture), intensity = to.intensity * weight;
    if (same) same.intensity += intensity;
    else if (to.texture) tables.push({ texture: to.texture, intensity });
    const kept = tables.filter((table) => table.intensity > 0).sort((a, b) => b.intensity - a.intensity).slice(0, MOST_TABLES);
    tables.splice(0, tables.length, ...kept);
  }
}
