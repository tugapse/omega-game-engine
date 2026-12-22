// A game's own quality levels ("Low", "Phone", "Photo mode"...): named overrides
// on top of whatever each scene has. Using one sets `EngineQuality.host`, so it
// holds for every scene and changes none. A game's options menu lists `names`
// and calls `use`.
import { CloudQuality, EngineQuality, QualityOverrides, ReflectionQuality, RenderQuality, ShadowMapSize } from './engine-quality';
import { RenderPipelineSettings } from './render-pipeline';
import { ShadowFilter } from './shadows';

/**
 * A named quality level.
 * @interface
 */
export interface QualityProfile {
  name: string;
  /** What it changes; the rest stays as each scene has it. */
  overrides: QualityOverrides;
}

/**
 * A project's profiles, and those its game starts with.
 * @interface
 */
export interface QualityProfileSet {
  profiles: QualityProfile[];
  /** The profile's name on computers; null: the scenes as they are. */
  desktop: string | null;
  /** The same on phones, tablets and other weak GPUs. */
  mobile: string | null;
}

/** The least and the most of each number, or the values a choice can have. */
const NUMBERS: Partial<Record<keyof QualityOverrides, readonly [number, number]>> = {
  renderScale: [0.1, 4], shadowDistance: [0.1, 4], terrainLodBias: [0.1, 4], grassRadius: [0.1, 4], grassDensity: [0, 4], treeDensity: [0, 4],
  maxSpotShadows: [0, 4], maxPointShadows: [0, 2], terrainDetailDistance: [20, 1000],
};
const CHOICES: Partial<Record<keyof QualityOverrides, readonly number[]>> = {
  shadowMapSize: [ShadowMapSize.Small, ShadowMapSize.Medium, ShadowMapSize.Large],
  reflections: [ReflectionQuality.Sky, ReflectionQuality.Probes, ReflectionQuality.Screen, ReflectionQuality.Fine],
  clouds: [CloudQuality.Flat, CloudQuality.Volume, CloudQuality.Fine],
  shadowFilter: [ShadowFilter.Hard, ShadowFilter.Soft, ShadowFilter.Softer],
};
const SWITCHES: readonly (keyof QualityOverrides)[] = ['dynamicResolution', 'shadows', 'triplanar', 'treeShadows'];

/**
 * The quality profiles of the running game.
 * Manages the loading, selection, and application of global rendering quality settings.
 * @class
 */
export class QualityProfiles {
  private static set: QualityProfileSet = QualityProfiles.read(null);
  private static active: string | null = null;

  /**
   * Takes a game's profiles, none of them in use yet.
   * @param set The profiles; null: none.
   */
  static load(set: QualityProfileSet | null): void {
    QualityProfiles.set = QualityProfiles.read(set);
    QualityProfiles.active = null;
  }

  /** The profiles' names, in order. */
  static get names(): string[] {
    return QualityProfiles.set.profiles.map((p) => p.name);
  }

  /** The profile in use, or null. */
  static get current(): string | null {
    return QualityProfiles.active;
  }

  /**
   * Uses a profile from the next frame on, in every scene.
   * @param name Its name; null: the scenes as they are.
   * @returns False when there is no such profile: nothing changes then.
   */
  static use(name: string | null): boolean {
    const profile = QualityProfiles.set.profiles.find((p) => p.name === name);
    if (name !== null && !profile) return false;
    EngineQuality.host = { ...profile?.overrides };
    QualityProfiles.active = name;
    return true;
  }

  /**
   * The profile the game starts with on this device.
   * @param gl The context it draws with, to tell a phone's GPU.
   * @returns The suggested profile name, or null.
   */
  static suggested(gl?: WebGL2RenderingContext): string | null {
    const weak = RenderPipelineSettings.suggestedQuality(gl) === RenderQuality.Low;
    return weak ? QualityProfiles.set.mobile : QualityProfiles.set.desktop;
  }

  /**
   * Reads profiles out of parsed JSON: what is missing or wrong is left out.
   * @param value The JSON.
   * @returns A fully constructed QualityProfileSet.
   */
  static read(value: unknown): QualityProfileSet {
    const json = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof QualityProfileSet, unknown>>;
    const profiles: QualityProfile[] = [];
    for (const p of Array.isArray(json.profiles) ? json.profiles : []) {
      const name = typeof p?.name === 'string' ? p.name.trim() : '';
      if (name && !profiles.some((other) => other.name === name)) profiles.push({ name, overrides: QualityProfiles.readOverrides(p.overrides) });
    }
    const known = (name: unknown) => profiles.find((p) => p.name === name)?.name ?? null;
    return { profiles, desktop: known(json.desktop), mobile: known(json.mobile) };
  }

  /**
   * Reads overrides from raw JSON values, applying clamping and type checking.
   * @param value The raw override value from JSON.
   * @returns A processed QualityOverrides object.
   */
  private static readOverrides(value: unknown): QualityOverrides {
    const json = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>, out: Record<string, number | boolean> = {};
    for (const [key, v] of Object.entries(json)) {
      const range = NUMBERS[key as keyof QualityOverrides], choices = CHOICES[key as keyof QualityOverrides];
      if (range && typeof v === 'number' && Number.isFinite(v)) out[key] = Math.min(range[1], Math.max(range[0], v));
      else if (choices && choices.includes(v as number)) out[key] = v as number;
      else if (SWITCHES.includes(key as keyof QualityOverrides) && typeof v === 'boolean') out[key] = v;
    }
    return out as QualityOverrides;
  }
}