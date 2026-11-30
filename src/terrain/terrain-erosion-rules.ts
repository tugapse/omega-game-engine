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

export const DEFAULT_EROSION_RULES: ErosionRules = {
  seed: 1, drops: 0.6, strength: 1, thermal: 6, talus: 40, slope: [0, 90], heights: [-10000, 10000], layers: [], biomes: [], fade: 4,
};

/** What the rules read from the terrain at a point (TerrainBehaviour has them all). */
export interface ErosionGround {
  grid: TerrainGrid;
  layerWeightsAt?(x: number, z: number, out: Float32Array): Float32Array;
  biomeWeightsAt?(x: number, z: number, out?: Float32Array): Float32Array | null;
}

const smoothstep = (a: number, b: number, x: number) => {
  if (b <= a) return x < a ? 0 : 1;
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const band = (v: number, lo: number, hi: number, fade: number) => smoothstep(lo - fade, lo + fade, v) * (1 - smoothstep(hi - fade, hi + fade, v));

/** How much the rules let erosion act at a terrain-space point (0 to 1), from the ground as it is now. */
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
 * Earth sliding: in each round, every vertex steeper than `talus` towards
 * its lowest neighbour gives it half the excess. Over the vertex box of the
 * chunks given (and a margin), in place.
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
 * Erodes the chunks given (all by default) by the rules: works out the
 * erosion, then blends it into the old heights by the rules' weight at each
 * vertex (weighed on the ground before it). Deterministic for a seed.
 * Returns whether anything changed.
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

/** The erosion rules on a terrain's entity (see the top of the file). It does nothing each frame. */
export class TerrainErosionBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainErosionBehaviour';

  static override instanciate(gl: WebGL2RenderingContext): TerrainErosionBehaviour {
    return new TerrainErosionBehaviour(gl);
  }

  rules: ErosionRules = structuredClone(DEFAULT_EROSION_RULES);
  /** Erode by the rules right after the relief generator runs (in the same undo step). */
  afterGenerate = false;
  /** Erode each chunk grown. */
  onGrow = false;

  constructor(public gl: WebGL2RenderingContext) {
    super();
    this._serializationIgnoreKeys.push('gl', 'rules');
  }

  get terrain(): TerrainBehaviour | undefined {
    return this.parent?.getBehaviour(TerrainBehaviour) ?? undefined;
  }

  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), rules: structuredClone(this.rules) };
  }

  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { rules, ...rest } = jsonObject as { rules?: Partial<ErosionRules> } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    if (rules && typeof rules === 'object') this.rules = { ...structuredClone(DEFAULT_EROSION_RULES), ...structuredClone(rules) };
  }

  /**
   * Erodes the terrain (or some chunks) by the rules. As one undo step of its
   * own, or inside the stroke the caller has open (`inStroke`).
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
