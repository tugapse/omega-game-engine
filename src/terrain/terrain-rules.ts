// The terrain's layers and the rules that place them, in TypeScript: the same
// sums as terrain.frag, so the rules can be baked into the splat ("apply the
// rules") and tested in Node. Keep the two in step.
import { GroundKind } from './terrain-textures';
import { MAX_TERRAIN_LAYERS } from './terrain-data';
import { Smooth } from '../core/smooth';

/**
 * @interface TerrainLayer
 * @description Defines the properties and rules for a single layer of terrain.
 */
export interface TerrainLayer {
  name: string;
  /** The texture made in code when there is no image. */
  ground: GroundKind;
  /** Images for the colour (alpha = height) and the normal map (alpha = roughness), optional. */
  albedoUri?: string;
  normalUri?: string;
  /** Metres per repeat of the texture. */
  tiling: number;
  normalStrength: number;
  /** How deep its relief is (m), from the height in its colour's alpha: near the camera its stones stand out (`TerrainMaterial.parallax`). Absent or 0: flat. */
  depth?: number;
  /** Multiplies the texture's roughness. */
  roughness: number;
  tint: [number, number, number];
  /** Whether the rules place it (else only painting does). Layer 0 is the base and covers everything. */
  auto: boolean;
  /** Heights (m, above the terrain's origin) it covers, and the width of the fade at each end. */
  height: [number, number];
  heightBlend: number;
  /** Slopes (degrees) it covers, and the width of the fade. */
  slope: [number, number];
  slopeBlend: number;
  /** How far (m) noise moves the edges of the rules. */
  noise: number;
}

/** How deep the relief of each ground made in code is (m). Grass and snow have none: it would not show. */
const GROUND_DEPTHS: Partial<Record<GroundKind, number>> = { cobble: 0.045, gravel: 0.04, rock: 0.1, dirt: 0.04, forest: 0.03, sand: 0.02 };

/** The terrain's layers: new ones, and where their rules place them. */
export class TerrainLayers {
  /**
   * Creates a new TerrainLayer instance with default values, allowing overrides for specific rules.
   * @param name The name of the terrain layer.
   * @param ground The ground texture kind for this layer.
   * @param rules Optional partial object containing specific layer rules to override defaults.
   * @returns A fully configured TerrainLayer object.
   */
  static make(name: string, ground: GroundKind, rules: Partial<TerrainLayer> = {}): TerrainLayer {
    return {
      name, ground, tiling: 6, normalStrength: 1, depth: TerrainLayers.depthOf(ground), roughness: 1, tint: [1, 1, 1], auto: true,
      height: [-1000, 1000], heightBlend: 3, slope: [0, 90], slopeBlend: 3, noise: 4,
      ...rules,
    };
  }

  /** The depth (m) a layer of a ground starts with (`TerrainLayer.depth`). */
  static depthOf(ground: GroundKind): number {
    return GROUND_DEPTHS[ground] ?? 0;
  }

  /**
   * Defines the default set of terrain layers used for generating the landscape.
   * The layers are ordered from base (grass) to top (snow).
   * @returns An array of configured TerrainLayer objects.
   */
  static defaults(): TerrainLayer[] {
    return [
      TerrainLayers.make('Relva', 'grass', { tiling: 5 }),
      TerrainLayers.make('Terra', 'dirt', { tiling: 6, slope: [20, 90], slopeBlend: 5 }),
      TerrainLayers.make('Rocha', 'rock', { tiling: 12, slope: [34, 90], slopeBlend: 4, normalStrength: 1.2 }),
      TerrainLayers.make('Neve', 'snow', { tiling: 8, height: [55, 1000], heightBlend: 6, slope: [0, 42], slopeBlend: 5, noise: 6 }),
    ];
  }

  /**
   * Calculates the weight of each terrain layer at a specific world point based on height, slope, and noise.
   * The weights are calculated sequentially, ensuring that higher layers are only placed where lower layers allow.
   * @param layers An array of TerrainLayer definitions.
   * @param height The current height above the terrain origin (m).
   * @param slope The current slope angle (degrees).
   * @param n The shared noise value from RuleNoise.at.
   * @param out An array to store the resulting layer weights (must be pre-allocated to MAX_TERRAIN_LAYERS).
   * @param biomes Optional array representing biome presence (used for biome-specific placement).
   * @param biomeLayers Optional array containing biome-specific layer weights.
   * @returns The Float32Array containing the calculated weights for each layer.
   */
  static autoWeights(
    layers: TerrainLayer[], height: number, slope: number, n: number, out: Float32Array = new Float32Array(MAX_TERRAIN_LAYERS),
    biomes?: ArrayLike<number>, biomeLayers?: ArrayLike<number>,
  ): Float32Array {
    out.fill(0);
    const count = Math.min(layers.length, MAX_TERRAIN_LAYERS);
    for (let i = 0; i < count; i++) {
      const l = layers[i];
      let c: number;
      if (i === 0) c = 1;
      else if (!l.auto) c = 0;
      else c = TerrainLayers.band(height + n * l.noise, l.height[0], l.height[1], l.heightBlend) * TerrainLayers.band(slope + n * l.noise * 0.5, l.slope[0], l.slope[1], l.slopeBlend);
      // The biomes that let the rules place it, by their weights here (as terrain.frag).
      if (i > 0 && biomes && biomeLayers) {
        let allowed = 0;
        for (let k = 0; k < 4; k++) allowed += (biomes[k] ?? 0) * (biomeLayers[i * 4 + k] ?? 1);
        c *= Math.min(allowed, 1);
      }
      for (let j = 0; j < i; j++) out[j] *= 1 - c;
      out[i] = c;
    }
    return out;
  }

  /**
   * Packs the properties of the terrain layers into uniform arrays suitable for passing to a shader.
   * @param layers An array of TerrainLayer objects.
   * @returns An object containing four Float32Arrays: tiling, height, slope, and tint, ready for shader uniforms.
   */
  static packUniforms(layers: TerrainLayer[]): { tiling: Float32Array; height: Float32Array; slope: Float32Array; tint: Float32Array } {
    const tiling = new Float32Array(MAX_TERRAIN_LAYERS * 4);
    const height = new Float32Array(MAX_TERRAIN_LAYERS * 4);
    const slope = new Float32Array(MAX_TERRAIN_LAYERS * 4);
    const tint = new Float32Array(MAX_TERRAIN_LAYERS * 4);
    layers.slice(0, MAX_TERRAIN_LAYERS).forEach((l, i) => {
      tiling.set([l.tiling, l.normalStrength, l.roughness, l.auto ? 1 : 0], i * 4);
      height.set([l.height[0], l.height[1], l.heightBlend, l.noise], i * 4);
      slope.set([l.slope[0], l.slope[1], l.slopeBlend, l.depth ?? 0], i * 4);
      tint.set([l.tint[0], l.tint[1], l.tint[2], 1], i * 4);
    });
    return { tiling, height, slope, tint };
  }

  /**
   * Calculates a blending factor based on a smoothstep function, creating a transition zone.
   * @param x The input value.
   * @param lo The lower threshold of the transition.
   * @param hi The upper threshold of the transition.
   * @param blend The width of the blend zone.
   * @returns A blending factor between 0 and 1.
   */
  private static band(x: number, lo: number, hi: number, blend: number): number {
    const b = Math.max(blend, 0.0001);
    return Smooth.step(lo - b, lo + b, x) * (1 - Smooth.step(hi - b, hi + b, x));
  }
}

// ---- The GLSL helpers, ported (functions.frag) ----

