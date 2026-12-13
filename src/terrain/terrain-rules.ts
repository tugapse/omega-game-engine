// The terrain's layers and the rules that place them, in TypeScript: the same
// sums as terrain.frag, so the rules can be baked into the splat ("apply the
// rules") and tested in Node. Keep the two in step.
import { GroundKind } from './terrain-textures';
import { MAX_TERRAIN_LAYERS } from './terrain-data';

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

/**
 * Creates a new TerrainLayer instance with default values, allowing overrides for specific rules.
 * @param name The name of the terrain layer.
 * @param ground The ground texture kind for this layer.
 * @param rules Optional partial object containing specific layer rules to override defaults.
 * @returns A fully configured TerrainLayer object.
 */
export function makeLayer(name: string, ground: GroundKind, rules: Partial<TerrainLayer> = {}): TerrainLayer {
  return {
    name, ground, tiling: 6, normalStrength: 1, roughness: 1, tint: [1, 1, 1], auto: true,
    height: [-1000, 1000], heightBlend: 3, slope: [0, 90], slopeBlend: 3, noise: 4,
    ...rules,
  };
}

/**
 * Defines the default set of terrain layers used for generating the landscape.
 * The layers are ordered from base (grass) to top (snow).
 * @returns An array of configured TerrainLayer objects.
 */
export function defaultLayers(): TerrainLayer[] {
  return [
    makeLayer('Relva', 'grass', { tiling: 5 }),
    makeLayer('Terra', 'dirt', { tiling: 6, slope: [20, 90], slopeBlend: 5 }),
    makeLayer('Rocha', 'rock', { tiling: 12, slope: [34, 90], slopeBlend: 4, normalStrength: 1.2 }),
    makeLayer('Neve', 'snow', { tiling: 8, height: [55, 1000], heightBlend: 6, slope: [0, 42], slopeBlend: 5, noise: 6 }),
  ];
}

// ---- The GLSL helpers, ported (functions.frag) ----

/**
 * Calculates the fractional part of a number.
 * @param x The input number.
 * @returns The fractional part of x.
 */
const fract = (x: number) => x - Math.floor(x);

/**
 * Generates a pseudo-random hash value based on 3D integer coordinates.
 * @param x The x coordinate.
 * @param y The y coordinate.
 * @param z The z coordinate.
 * @returns A pseudo-random number between 0 and 1.
 */
function hash3D(x: number, y: number, z: number): number {
  let px = fract(x * 0.1031), py = fract(y * 0.1031), pz = fract(z * 0.1031);
  const d = px * (pz + 31.32) + py * (py + 31.32) + pz * (px + 31.32);
  px += d; py += d; pz += d;
  return fract((px + py) * pz);
}

/**
 * Computes a 3D Perlin-like noise value at a given world point.
 * @param x The world x coordinate.
 * @param y The world y coordinate.
 * @param z The world z coordinate.
 * @returns A noise value between -1 and 1 (approximately).
 */
export function noise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const h = (a: number, b: number, c: number) => hash3D(ix + a, iy + b, iz + c);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  return lerp(
    lerp(lerp(h(0, 0, 0), h(1, 0, 0), ux), lerp(h(0, 1, 0), h(1, 1, 0), ux), uy),
    lerp(lerp(h(0, 0, 1), h(1, 0, 1), ux), lerp(h(0, 1, 1), h(1, 1, 1), ux), uy),
    uz,
  );
}

/**
 * Smoothly interpolates a value between 0 and 1 based on a range [a, b].
 * @param a The lower bound of the range.
 * @param b The upper bound of the range.
 * @param x The input value to evaluate.
 * @returns The smoothed interpolation factor (0 to 1).
 */
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Calculates a blending factor based on a smoothstep function, creating a transition zone.
 * @param x The input value.
 * @param lo The lower threshold of the transition.
 * @param hi The upper threshold of the transition.
 * @param blend The width of the blend zone.
 * @returns A blending factor between 0 and 1.
 */
function band(x: number, lo: number, hi: number, blend: number): number {
  const b = Math.max(blend, 0.0001);
  return smoothstep(lo - b, lo + b, x) * (1 - smoothstep(hi - b, hi + b, x));
}

/**
 * Calculates the shared noise value used by terrain placement rules at a specific world point.
 * This function combines two different frequency noise samples.
 * @param x The world x coordinate.
 * @param y The world y coordinate.
 * @param z The world z coordinate.
 * @returns A combined noise value used for rule evaluation.
 */
export function ruleNoise(x: number, y: number, z: number): number {
  return noise3D(x * 0.09, y * 0.09, z * 0.09) * 0.65 + noise3D(x * 0.31, y * 0.31, z * 0.31) * 0.35 - 0.5;
}

/**
 * Calculates the weight of each terrain layer at a specific world point based on height, slope, and noise.
 * The weights are calculated sequentially, ensuring that higher layers are only placed where lower layers allow.
 * @param layers An array of TerrainLayer definitions.
 * @param height The current height above the terrain origin (m).
 * @param slope The current slope angle (degrees).
 * @param n The shared noise value from ruleNoise.
 * @param out An array to store the resulting layer weights (must be pre-allocated to MAX_TERRAIN_LAYERS).
 * @param biomes Optional array representing biome presence (used for biome-specific placement).
 * @param biomeLayers Optional array containing biome-specific layer weights.
 * @returns The Float32Array containing the calculated weights for each layer.
 */
export function terrainAutoWeights(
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
    else c = band(height + n * l.noise, l.height[0], l.height[1], l.heightBlend) * band(slope + n * l.noise * 0.5, l.slope[0], l.slope[1], l.slopeBlend);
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
export function packLayerUniforms(layers: TerrainLayer[]): { tiling: Float32Array; height: Float32Array; slope: Float32Array; tint: Float32Array } {
  const tiling = new Float32Array(MAX_TERRAIN_LAYERS * 4);
  const height = new Float32Array(MAX_TERRAIN_LAYERS * 4);
  const slope = new Float32Array(MAX_TERRAIN_LAYERS * 4);
  const tint = new Float32Array(MAX_TERRAIN_LAYERS * 4);
  layers.slice(0, MAX_TERRAIN_LAYERS).forEach((l, i) => {
    tiling.set([l.tiling, l.normalStrength, l.roughness, l.auto ? 1 : 0], i * 4);
    height.set([l.height[0], l.height[1], l.heightBlend, l.noise], i * 4);
    slope.set([l.slope[0], l.slope[1], l.slopeBlend, 0], i * 4);
    tint.set([l.tint[0], l.tint[1], l.tint[2], 1], i * 4);
  });
  return { tiling, height, slope, tint };
}