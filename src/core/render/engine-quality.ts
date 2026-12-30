// The engine's level of detail in one place: the presets (Low to Ultra), and
// the host override layer. A host (an editor's preview, a game's options
// menu) sets `EngineQuality.host`; it is never saved with a scene. Every
// reader takes `scene value ⊕ host override` through the helpers below:
// numbers the scene has are multiplied, choices are replaced.
import { ShadowFilter } from "./shadows";

/** Side of the shadow atlas, in pixels. */
export enum ShadowMapSize {
  Small = 1024,
  Medium = 2048,
  Large = 4096,
}

/** What reflective surfaces show, each adding to the one before. Water that mirrors the scene follows it too. */
export enum ReflectionQuality {
  /** The sky. */
  Sky = 0,
  /** And what the reflection probes see. */
  Probes = 1,
  /** And, in water, what is on the screen. */
  Screen = 2,
  /** The same, looked for in smaller steps. */
  Fine = 3,
}

/** How clouds are drawn in skies that give them a volume (`SkyboxShader.clouds.volumetric`). */
export enum CloudQuality {
  /** Flat, as in the other skies. */
  Flat = 0,
  Volume = 1,
  /** In a picture twice the side: four times the work. */
  Fine = 2,
}

/** How much of the scene's post-process volumes is drawn. */
export enum PostQuality {
  /** None of it. */
  Off = 0,
  /** Only what costs next to nothing and makes the mood: colours, colour tables, vignette and automatic exposure. */
  Essential = 1,
  /** With bloom, contact shadows and depth of field, drawn with less detail. */
  Light = 2,
  /** All of it. */
  Full = 3,
}

/** How the jagged edges of the picture are smoothed. */
export enum AntiAliasing {
  None = 0,
  /** Over the finished picture: cheap, a little softer. */
  Fxaa = 1,
  /** Four samples of every edge as it is drawn: sharper and steadier, for more memory and work. Not for the holes of a cut-out image. */
  Msaa = 2,
}

/** Presets for `RenderPipelineSettings.applyQuality` and `Scene.applyQuality`. */
export enum RenderQuality {
  /** Phones and weak integrated GPUs. */
  Low = 0,
  Medium = 1,
  /** Desktop GPUs: everything on. */
  High = 2,
  /** High with longer shadows, the terrain in full detail further out, and more grass. */
  Ultra = 3,
}

/**
 * Overrides on top of a scene's own settings. Absent (undefined) means "as
 * the scene". Multipliers where the scene has a number, replacements where it
 * has a choice.
 */
export interface QualityOverrides {
  /** Multiplies `renderScale`. */
  renderScale?: number;
  dynamicResolution?: boolean;
  shadows?: boolean;
  /** Multiplies `shadowDistance`. */
  shadowDistance?: number;
  shadowMapSize?: ShadowMapSize;
  shadowFilter?: ShadowFilter;
  maxSpotShadows?: number;
  maxPointShadows?: number;
  /** Metres: replaces `terrainDetailDistance`. */
  terrainDetailDistance?: number;
  reflections?: ReflectionQuality;
  clouds?: CloudQuality;
  postEffects?: PostQuality;
  antiAliasing?: AntiAliasing;
  /** Multiplies every terrain's `lodBias`. */
  terrainLodBias?: number;
  triplanar?: boolean;
  /** The depth of the terrain layers' relief near the camera (`TerrainLayer.depth`). */
  parallax?: boolean;
  /** Multiply every grass behaviour's `radius` and `density`. */
  grassRadius?: number;
  grassDensity?: number;
  /** Multiplies every vegetation behaviour's `density`. */
  treeDensity?: number;
  treeShadows?: boolean;
  /** Multiplies how many particles every system makes. */
  particleDensity?: number;
  /** Particles that fade into what is behind them (`ParticleSystemBehaviour.softness`); false: none do, which saves a copy of the picture. */
  softParticles?: boolean;
}

/** The part of a preset that lives on the scene's render pipeline. */
export interface PipelineQuality {
  renderScale: number;
  dynamicResolution: boolean;
  shadowsEnabled: boolean;
  shadowDistance: number;
  shadowMapSize: ShadowMapSize;
  shadowFilter: ShadowFilter;
  maxSpotShadows: number;
  maxPointShadows: number;
  terrainDetailDistance: number;
  reflections: ReflectionQuality;
  clouds: CloudQuality;
  postEffects: PostQuality;
}

/**
 * The part of a preset that lives on each terrain's behaviours (terrain,
 * grass, trees). Tree density is not here: how wooded a world is belongs to
 * its design, so presets only take the trees' shadows away.
 */
export interface TerrainQuality {
  lodBias: number;
  triplanar: boolean;
  parallax: boolean;
  grassRadius: number;
  grassDensity: number;
  treeShadows: boolean;
}

/**
 * Defines a complete quality preset combining pipeline and terrain settings.
 */
export interface QualityPreset {
  pipeline: PipelineQuality;
  terrain: TerrainQuality;
}

/** Every preset, in full. High is the engine's defaults. */
export const QUALITY_PRESETS: Readonly<Record<RenderQuality, QualityPreset>> = {
  [RenderQuality.Low]: {
    pipeline: {
      renderScale: 0.5, dynamicResolution: true, shadowsEnabled: true, shadowDistance: 40,
      shadowMapSize: ShadowMapSize.Small, shadowFilter: ShadowFilter.Soft, maxSpotShadows: 1, maxPointShadows: 0,
      terrainDetailDistance: 60, reflections: ReflectionQuality.Sky, clouds: CloudQuality.Flat, postEffects: PostQuality.Light,
    },
    terrain: { lodBias: 0.6, triplanar: false, parallax: false, grassRadius: 35, grassDensity: 4, treeShadows: false },
  },
  [RenderQuality.Medium]: {
    pipeline: {
      renderScale: 0.75, dynamicResolution: true, shadowsEnabled: true, shadowDistance: 50,
      shadowMapSize: ShadowMapSize.Medium, shadowFilter: ShadowFilter.Soft, maxSpotShadows: 2, maxPointShadows: 1,
      terrainDetailDistance: 100, reflections: ReflectionQuality.Probes, clouds: CloudQuality.Flat, postEffects: PostQuality.Light,
    },
    terrain: { lodBias: 0.8, triplanar: true, parallax: false, grassRadius: 45, grassDensity: 6, treeShadows: true },
  },
  [RenderQuality.High]: {
    pipeline: {
      renderScale: 1, dynamicResolution: false, shadowsEnabled: true, shadowDistance: 60,
      shadowMapSize: ShadowMapSize.Large, shadowFilter: ShadowFilter.Softer, maxSpotShadows: 4, maxPointShadows: 2,
      terrainDetailDistance: 150, reflections: ReflectionQuality.Screen, clouds: CloudQuality.Volume, postEffects: PostQuality.Full,
    },
    terrain: { lodBias: 1, triplanar: true, parallax: true, grassRadius: 60, grassDensity: 8, treeShadows: true },
  },
  [RenderQuality.Ultra]: {
    pipeline: {
      renderScale: 1, dynamicResolution: false, shadowsEnabled: true, shadowDistance: 120,
      shadowMapSize: ShadowMapSize.Large, shadowFilter: ShadowFilter.Softer, maxSpotShadows: 10, maxPointShadows: 2,
      terrainDetailDistance: 400, reflections: ReflectionQuality.Fine, clouds: CloudQuality.Fine, postEffects: PostQuality.Full,
    },
    terrain: { lodBias: 1.5, triplanar: true, parallax: true, grassRadius: 90, grassDensity: 10, treeShadows: true },
  },
};

/** Settings that carry the terrain detail distance (the scene's render pipeline settings). */
interface DetailSource { terrainDetailDistance: { value: number }; reflections?: ReflectionQuality; clouds?: CloudQuality }

/**
 * Manages the current rendering quality settings, allowing for scene-specific
 * presets and host-level overrides.
 */
export class EngineQuality {
  /** How much reflective surfaces show now. */
  public static get reflections(): ReflectionQuality {
    return EngineQuality.host.reflections ?? EngineQuality.current?.reflections ?? ReflectionQuality.Screen;
  }

  /** How clouds with a volume are drawn now. */
  public static get clouds(): CloudQuality {
    return EngineQuality.host.clouds ?? EngineQuality.current?.clouds ?? CloudQuality.Volume;
  }

  /** How many steps water looks for what it mirrors on the screen; 0: it does not. */
  public static get mirrorSteps(): number {
    return [0, 0, 16, 40][EngineQuality.reflections] ?? 0;
  }

  /** Set by the host, never saved. Replace it or change its fields: both take effect on the next frame. */
  public static host: QualityOverrides = {};

  /** The settings of the scene being drawn, set by the render pipeline each frame. */
  public static current: DetailSource | null = null;

  /** Default terrain detail distance (m), for scenes saved before it was a setting. */
  public static readonly DEFAULT_DETAIL_DISTANCE = 150;

  /**
   * Calculates the effective value by multiplying the base value by the host's multiplier.
   * @param value The base numerical value from the scene or preset.
   * @param key The key identifying the multiplier (e.g., 'renderScale').
   * @returns The scaled value.
   */
  public static scale(value: number, key: MultiplierKey): number {
    const k = EngineQuality.host[key];
    return k === undefined ? value : value * k;
  }

  /**
   * Retrieves the effective choice value, using the host override if present,
   * otherwise falling back to the provided default value.
   * @template K The key type extending ChoiceKey.
   * @param value The default value if no host override exists.
   * @param key The key identifying the choice (e.g., 'dynamicResolution').
   * @returns The resolved choice value.
   */
  public static pick<K extends ChoiceKey>(value: NonNullable<QualityOverrides[K]>, key: K): NonNullable<QualityOverrides[K]> {
    const v = EngineQuality.host[key];
    return (v === undefined || v === null ? value : v) as NonNullable<QualityOverrides[K]>;
  }

  /**
   * Gets the effective terrain detail distance. It checks the current scene's
   * value, falling back to the default, and finally checks for a host override.
   * @returns The effective terrain detail distance in metres.
   */
  public static get terrainDetailDistance(): number {
    const own = EngineQuality.current?.terrainDetailDistance.value ?? EngineQuality.DEFAULT_DETAIL_DISTANCE;
    return EngineQuality.host.terrainDetailDistance ?? own;
  }

  /**
   * Clears all host-level overrides, reverting to scene/preset defaults for the next frame.
   */
  public static resetHost(): void {
    EngineQuality.host = {};
  }

  /**
   * Retrieves a complete quality preset based on the specified RenderQuality enum.
   * Defaults to High if the provided quality is not found.
   * @param quality The desired quality level.
   * @returns The corresponding QualityPreset.
   */
  static preset(quality: RenderQuality): QualityPreset {
    return QUALITY_PRESETS[quality] ?? QUALITY_PRESETS[RenderQuality.High];
  }
}

type MultiplierKey = "renderScale" | "shadowDistance" | "terrainLodBias" | "grassRadius" | "grassDensity" | "treeDensity" | "particleDensity";
type ChoiceKey = Exclude<keyof QualityOverrides, MultiplierKey | "terrainDetailDistance">;