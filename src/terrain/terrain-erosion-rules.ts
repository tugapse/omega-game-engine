// Erosion with rules, as a behaviour on the terrain's entity: its settings
// are saved with the scene and applied on demand ("Erode now"), after a
// Generate, or to each chunk grown. Two kinds:
//   - hydraulic: the engine's water drops (`erode`), run over every chunk;
//   - thermal: earth slides down wherever the ground is steeper than a
//     talus angle, which softens cliffs into scree slopes.
// The rules say where it acts: a slope band, a height band, the layers and
// the biomes, each with a soft edge. The erosion is worked out over the whole
// area, then blended into the old heights by the rules' weight there, so a
// rule's edge never leaves a step.
import { vec3 } from 'gl-matrix';
import { erode } from './terrain-erosion';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { MAX_TERRAIN_LAYERS, TerrainChunkData, TerrainGrid } from './terrain-data';
import { seededRandom } from './terrain-noise';
import { TerrainBehaviour } from './terrain-behaviour';
import { touchAround } from './terrain-brush';

/**
 * @interface ErosionRules
 * @description Defines the parameters and constraints for terrain erosion simulation.
 */
export interface ErosionRules {
  seed: number;
  /** Water drops a square metre (0 for no hydraulic erosion). */
  drops: number;
  /** How much each drop takes and leaves (0 to 2). */
  strength: number;
  /** Rounds of earth sliding (0 for no thermal erosion). */
  thermal: number;
  /** The steepest slope earth stays on (degrees): steeper ground slides. */
  talus: number;
  /** Where it acts: slopes (degrees) and heights (m, terrain space), each with a soft edge of `fade`. */
  slope: [number, number];
  heights: [number, number];
  /** The layers (indices) it acts on; everywhere when empty. */
  layers: number[];
  /** The biomes (indices) it acts in; everywhere when empty. */
  biomes: number[];
  /** Width of the rules' soft edges (degrees for slope, metres for height). */
  fade: number;
}

/**
 * @constant DEFAULT_EROSION_RULES
 * @description A set of default parameters for terrain erosion rules.
 */
export const DEFAULT_EROSION_RULES: ErosionRules = {
  seed: 1, drops: 0.6, strength: 1, thermal: 6, talus: 40, slope: [0, 90], heights: [-10000, 10000], layers: [], biomes: [], fade: 4,
};

/**
 * @interface ErosionGround
 * @description Provides the necessary terrain data context for calculating erosion weights at a specific point.
 */
export interface ErosionGround {
  grid: TerrainGrid;
  /** Optional function to retrieve layer weights at a point. */
  layerWeightsAt?(x: number, z: number, out: Float32Array): Float32Array;
  /** Optional function to retrieve biome weights at a point. */
  biomeWeightsAt?(x: number, z: number, out?: Float32Array): Float32Array | null;
}

/**
 * Calculates a smooth step function.
 * @param a The lower bound.
 * @param b The upper bound.
 * @param x The value to evaluate.
 * @returns The smoothed value between 0 and 1.
 */
const smoothstep = (a: number, b: number, x: number) => {
  if (b <= a) return x < a ? 0 : 1;
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Creates a band function that smoothly transitions between 0 and 1 based on a value within a range,
 * fading out near the edges defined by `fade`.
 * @param v The value to test.
 * @param lo The lower bound of the active range.
 * @param hi The upper bound of the active range.
 * @param fade The width of the soft edge.
 * @returns A weight value between 0 and 1.
 */
const band = (v: number, lo: number, hi: number, fade: number) => smoothstep(lo - fade, lo + fade, v) * (1 - smoothstep(hi - fade, hi + fade, v));

/**
 * Calculates the weight of erosion action at a specific terrain point based on the provided rules and terrain data.
 * @param ground The terrain context containing grid and weight accessors.
 * @param rules The erosion rules to apply.
 * @param x The X coordinate in terrain space.
 * @param z The Z coordinate in terrain space.
 * @param scratch A scratch object to hold temporary data like normal vectors and weights.
 * @returns The calculated erosion weight (0 to 1).
 */
export function ruleWeight(ground: ErosionGround, rules: ErosionRules, x: number, z: number, scratch = { normal: vec3.create(), layers: new Float32Array(MAX_TERRAIN_LAYERS), biomes: new Float32Array(4) }): number {
  const h = ground.grid.heightAt(x, z);
  if (h === undefined) return 0;
  const n = ground.grid.normalAt(x, z, scratch.normal as any);
  const slope = n ? Math.acos(Math.min(Math.max(n[1], 0), 1)) * 180 / Math.PI : 0;
  let w = band(slope, rules.slope[0], rules.slope[1], rules.fade) * band(h, rules.heights[0], rules.heights[1], rules.fade);
  if (w > 0 && rules.layers.length && ground.layerWeightsAt) {
    ground.layerWeightsAt(x, z, scratch.layers);
    let f = 0;
    for (const l of rules.layers) f += scratch.layers[l] ?? 0;
    w *= Math.min(f, 1);
  }
  if (w > 0 && rules.biomes.length && ground.biomeWeightsAt) {
    const b = ground.biomeWeightsAt(x, z, scratch.biomes);
    if (b) {
      let f = 0;
      for (const k of rules.biomes) f += b[k] ?? 0;
      w *= Math.min(f, 1);
    }
  }
  return w;
}

/**
 * Earth sliding simulation (thermal erosion). In each round, vertices steeper than `talus`
 * transfer half of the excess height to their lowest neighbor. This is performed over
 * the vertex box of the specified chunks.
 * @param grid The terrain grid to modify.
 * @param chunks The chunks involved in the erosion calculation.
 * @param rounds The number of simulation rounds to run.
 * @param talus The maximum slope angle (in degrees) for earth to remain stable.
 */
export function thermalErosion(grid: TerrainGrid, chunks: TerrainChunkData[], rounds: number, talus: number): void {
  if (rounds <= 0 || !chunks.length) return;
  const n = grid.settings.resolution, s = grid.settings.size / n;
  const pad = 2;
  const gi0 = Math.min(...chunks.map((c) => c.cx * n)) - pad, gj0 = Math.min(...chunks.map((c) => c.cz * n)) - pad;
  const gi1 = Math.max(...chunks.map((c) => (c.cx + 1) * n)) + pad, gj1 = Math.max(...chunks.map((c) => (c.cz + 1) * n)) + pad;
  const W = gi1 - gi0 + 1, H = gj1 - gj0 + 1;
  const hs = new Float32Array(W * H), has = new Uint8Array(W * H), dirty = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const h = grid.vertexHeight(gi0 + i, gj0 + j);
    if (h !== undefined) { hs[j * W + i] = h; has[j * W + i] = 1; }
  }
  const max = Math.tan(Math.min(Math.max(talus, 1), 89) * Math.PI / 180) * s;
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let r = 0; r < rounds; r++) {
    // Alternate the sweep's direction, so earth does not drift one way.
    const flip = r % 2 === 1;
    for (let jj = 0; jj < H; jj++) {
      const j = flip ? H - 1 - jj : jj;
      for (let ii = 0; ii < W; ii++) {
        const i = flip ? W - 1 - ii : ii, k = j * W + i;
        if (!has[k]) continue;
        let low = -1, drop = max;
        for (const [di, dj] of near) {
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
          const q = nj * W + ni;
          if (!has[q]) continue;
          const d = hs[k] - hs[q];
          if (d > drop) { drop = d; low = q; }
        }
        if (low < 0) continue;
        const move = (drop - max) * 0.5;
        hs[k] -= move; hs[low] += move;
        dirty[k] = dirty[low] = 1;
      }
    }
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (dirty[j * W + i]) grid.setVertexHeight(gi0 + i, gj0 + j, hs[j * W + i]);
  }
}

/**
 * Erodes the specified chunks (or all chunks by default) according to the provided rules.
 * The erosion calculation is performed across the entire area, and the results are blended
 * into the original heights using the calculated rule weights at each vertex.
 * @param ground The terrain context providing grid and weight access.
 * @param rules Optional partial set of erosion rules to override defaults.
 * @param only Optional array of chunks to apply erosion to. If null/undefined, all chunks are used.
 * @returns {boolean} True if any height change occurred, false otherwise.
 */
export function erodeByRules(ground: ErosionGround, rules: Partial<ErosionRules> = {}, only?: TerrainChunkData[]): boolean {
  const r = { ...DEFAULT_EROSION_RULES, ...rules };
  const grid = ground.grid;
  const chunks = only ?? grid.all();
  if (!chunks.length || (r.drops <= 0 && r.thermal <= 0)) return false;
  const n = grid.settings.resolution, n1 = n + 1;
  const targets = new Set(chunks);
  // The chunks beside the given ones that are not given: the erosion reaches into them, so they are put back as
  // they were, and the given chunks' erosion fades out towards them (their shared borders stay as they are).
  const others = only
    ? grid.all().filter((c) => !targets.has(c) && chunks.some((o) => Math.abs(o.cx - c.cx) <= 1 && Math.abs(o.cz - c.cz) <= 1))
    : [];
  const edgeFade = 16;
  const toOthers = (x: number, z: number) => {
    let d = Infinity;
    for (const c of others) {
      const dx = Math.max(c.originX - x, 0, x - (c.originX + c.size)), dz = Math.max(c.originZ - z, 0, z - (c.originZ + c.size));
      d = Math.min(d, Math.hypot(dx, dz));
    }
    return d;
  };
  // 1. The rules' weight and the old heights at every vertex, on the ground as it is.
  const scratch = { normal: vec3.create(), layers: new Float32Array(MAX_TERRAIN_LAYERS), biomes: new Float32Array(4) };
  const before = new Map<TerrainChunkData, { heights: Float32Array; weights: Float32Array }>();
  let any = false;
  for (const c of chunks) {
    const weights = new Float32Array(n1 * n1);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = c.originX + i * c.spacing, z = c.originZ + j * c.spacing;
      let w = ruleWeight(ground, r, x, z, scratch);
      if (w > 0 && others.length) w *= smoothstep(0, edgeFade, toOthers(x, z));
      weights[j * n1 + i] = w;
      any ||= w > 0;
    }
    before.set(c, { heights: c.heights.slice(), weights });
  }
  for (const c of others) before.set(c, { heights: c.heights.slice(), weights: new Float32Array(n1 * n1) });
  if (!any) return false;
  // 2. The erosion, over the whole area.
  if (r.drops > 0) {
    for (const c of chunks) {
      const random = seededRandom((r.seed * 2654435761) ^ (c.cx * 374761393) ^ (c.cz * 668265263));
      const drops = Math.round(r.drops * c.size * c.size);
      // A brush covering the chunk to its corners, even all over.
      erode(grid, c.originX + c.size / 2, c.originZ + c.size / 2, { radius: c.size * 0.72, strength: r.strength, hardness: 1 }, drops, random);
    }
  }
  thermalErosion(grid, chunks, Math.round(r.thermal), r.talus);
  // 3. Blended into the old heights by the weights: a shared vertex has the same weight in every copy
  // (the same point; zero on a border with a chunk not given), so the copies stay equal.
  for (const [c, b] of before) {
    for (let k = 0; k < c.heights.length; k++) c.heights[k] = b.heights[k] + (c.heights[k] - b.heights[k]) * b.weights[k];
  }
  for (const c of grid.all()) c.heightVersion++;
  const i0 = Math.min(...chunks.map((c) => c.cx * n)), j0 = Math.min(...chunks.map((c) => c.cz * n));
  const i1 = Math.max(...chunks.map((c) => (c.cx + 1) * n)), j1 = Math.max(...chunks.map((c) => (c.cz + 1) * n));
  touchAround(grid, { i0: i0 - 3, j0: j0 - 3, i1: i1 + 3, j1: j1 + 3 });
  return true;
}

/**
 * @class TerrainErosionBehaviour
 * @description Implements the erosion logic as a behavior attached to a Terrain entity. It manages
 * the erosion rules and applies the simulation when triggered.
 */
export class TerrainErosionBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainErosionBehaviour';

  /**
   * @method instanciate
   * @description Factory method to create a new instance of TerrainErosionBehaviour.
   * @param gl The WebGL2RenderingContext required for initialization.
   * @returns {TerrainErosionBehaviour} A new instance of the behaviour.
   */
  static override instanciate(gl: WebGL2RenderingContext): TerrainErosionBehaviour {
    return new TerrainErosionBehaviour(gl);
  }

  rules: ErosionRules = structuredClone(DEFAULT_EROSION_RULES);
  /** Erode by the rules right after the relief generator runs (in the same undo step). */
  afterGenerate = false;
  /** Erode each chunk grown. */
  onGrow = false;

  /**
   * @constructor
   * @param gl The WebGL2RenderingContext.
   */
  constructor(public gl: WebGL2RenderingContext) {
    super();
    this._serializationIgnoreKeys.push('gl', 'rules');
  }

  /**
   * @getter terrain
   * @description Retrieves the associated TerrainBehaviour instance, if available.
   * @returns {TerrainBehaviour | undefined} The terrain behaviour object.
   */
  get terrain(): TerrainBehaviour | undefined {
    return this.parent?.getBehaviour(TerrainBehaviour) ?? undefined;
  }

  /**
   * @method toJsonObject
   * @description Serializes the behaviour state into a JSON structure, including the current erosion rules.
   * @returns {JsonSerializedData} The serialized data object.
   */
  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), rules: structuredClone(this.rules) };
  }

  /**
   * @method fromJson
   * @description Deserializes the behaviour state from a JSON object, restoring the erosion rules.
   * @param jsonObject The JSON data containing the behaviour state.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { rules, ...rest } = jsonObject as { rules?: Partial<ErosionRules> } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    if (rules && typeof rules === 'object') this.rules = { ...structuredClone(DEFAULT_EROSION_RULES), ...structuredClone(rules) };
  }

  /**
   * @method apply
   * @description Executes the erosion simulation on the terrain. This can be called once (e.g., after generation)
   * or iteratively (e.g., on chunk growth).
   * @param chunks Optional array of chunks to target. If omitted, all chunks are processed.
   * @param inStroke Flag indicating if the operation is part of an ongoing user stroke.
   * @returns {boolean} True if the terrain heights were modified, false otherwise.
   */
  apply(chunks?: TerrainChunkData[], inStroke = false): boolean {
    const t = this.terrain;
    if (!t) return false;
    const targets = chunks ?? t.grid.all();
    if (!inStroke) t.beginStroke('heights');
    // The erosion reaches a little past its chunks: their neighbours are saved too.
    const saved = new Set<TerrainChunkData>();
    for (const c of targets) {
      for (const o of t.grid.all()) if (Math.abs(o.cx - c.cx) <= 1 && Math.abs(o.cz - c.cz) <= 1 && !saved.has(o)) { saved.add(o); t.history.save(o); }
    }
    const changed = erodeByRules(t, this.rules, chunks);
    if (!inStroke) t.endStroke();
    return changed;
  }
}