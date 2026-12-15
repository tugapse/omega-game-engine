// Terrain details from the editor's baked props: each of the terrain's
// scattering behaviours (trees, grass, stones, outcrops) can hold a library of
// entries, each a prop and where it grows (its own layers, heights, slope),
// how common it is and its size range. An empty library keeps the behaviour's
// built-in look (older scenes); `builtin:<name>` entries name those looks.
//
// The layer cover is worked out once per candidate; each entry only weighs it
// with its own layers.
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Mesh } from '../core/mesh';
import { Resources } from '../core/resources/resources';
import { SceneEntity } from '../entities/entity';
import { propLodAt, propMesh, PropSet } from '../props/prop-set';
import { LitShader } from '../shaders/lit-shader';

/** One prop in a behaviour's library. */
export interface TerrainPropEntry {
  /** The baked prop (`asset://<id>` of a .prop.bin), or `builtin:<name>` for one of the behaviour's own looks. */
  asset: string;
  /** How common beside the other entries (1 = as common). */
  weight: number;
  /** The texture layers it grows on; empty: the behaviour's own layers. */
  layers: number[];
  /** Terrain heights it grows between (faded at the ends), or none. */
  heights?: [number, number];
  /** The steepest ground it grows on, in degrees, or none. */
  slope?: number;
  /** Scale range: the prop's own size (metres, as baked) times this. */
  size: [number, number];
  /** Off: kept in the library, not drawn. */
  enabled: boolean;
}

/** The prefix of entries that name a behaviour's built-in look. */
export const BUILTIN_PROP = 'builtin:';

/** Most entries a library holds (more are ignored). */
export const MAX_PROP_ENTRIES = 8;

/** Variants a scattered item may pick: wrapped round each prop's own count, so loading a prop never moves the others. */
export const ENTRY_VARIANTS = 8;

/**
 * Reference sizes (m) of the categories drawn from props: an entry's `size`
 * multiplies these, as it multiplies a built-in look's own size. Props are
 * baked in prop units (a tree 1 high, a model 1 across), not metres.
 */
export const PROP_METRES = {
  /** A tree's height. */
  tree: 9,
  /** A stone's width. */
  stone: 0.25,
};

/**
 * Metres of one prop unit for a reference size: `metres` over the prop's
 * height or width. 1 while the prop is not loaded (nothing is drawn then).
 * @param set The loaded prop, if any.
 * @param metres The reference size (m).
 * @param by Measure the prop's height or its width.
 */
export function propUnit(set: PropSet | null | undefined, metres: number, by: 'height' | 'width'): number {
  const f = set?.header.footprint;
  if (!f) return 1;
  const across = by === 'height' ? f.height : f.radius * 2;
  return across > 0 ? metres / across : 1;
}

/**
 * The entry with its size range times `unit`.
 * @param entry The entry.
 * @param unit The factor.
 */
export function scaledEntry(entry: TerrainPropEntry, unit: number): TerrainPropEntry {
  return unit === 1 ? entry : { ...entry, size: [entry.size[0] * unit, entry.size[1] * unit] };
}

/**
 * A new entry with the usual numbers.
 * @param asset The prop, or `builtin:<name>`.
 * @param rest Anything to change.
 * @returns The entry.
 */
export function propEntry(asset: string, rest: Partial<TerrainPropEntry> = {}): TerrainPropEntry {
  return { asset, weight: 1, layers: [], size: [0.8, 1.2], enabled: true, ...rest };
}

/**
 * Entries from saved data, cleaned: unknown fields dropped, numbers checked, at most MAX_PROP_ENTRIES.
 * @param raw What a scene holds.
 * @returns The entries ([] for anything else).
 */
export function readPropEntries(raw: unknown): TerrainPropEntry[] {
  if (!Array.isArray(raw)) return [];
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const pair = (v: unknown): [number, number] | undefined => (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? [v[0], v[1]] : undefined);
  const out: TerrainPropEntry[] = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object' || typeof (e as TerrainPropEntry).asset !== 'string' || !(e as TerrainPropEntry).asset) continue;
    const r = e as Partial<TerrainPropEntry>;
    const entry: TerrainPropEntry = {
      asset: r.asset!,
      weight: Math.max(0, num(r.weight, 1)),
      layers: Array.isArray(r.layers) ? r.layers.filter((l) => Number.isInteger(l) && l >= 0 && l < 8) : [],
      size: pair(r.size) ?? [0.8, 1.2],
      enabled: r.enabled !== false,
    };
    const heights = pair(r.heights);
    if (heights) entry.heights = heights;
    if (typeof r.slope === 'number' && Number.isFinite(r.slope)) entry.slope = r.slope;
    out.push(entry);
    if (out.length >= MAX_PROP_ENTRIES) break;
  }
  return out;
}

/**
 * The entries as saved (copies).
 * @param entries The library.
 */
export function writePropEntries(entries: TerrainPropEntry[]): TerrainPropEntry[] {
  return entries.map((e) => structuredClone(e));
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * How much a place suits an entry, 0 to 1: its layers' cover there (the
 * behaviour's own layers when it has none; none at all: 0), faded by its
 * heights and slope.
 * @param entry The entry.
 * @param cover The layers' weights at the place (8).
 * @param fallback The behaviour's own layers.
 * @param h The ground's height.
 * @param slope The ground's slope in degrees (ignored when the entry has no slope limit).
 */
export function entryFit(entry: TerrainPropEntry, cover: Float32Array, fallback: readonly number[], h: number, slope = 0): number {
  const layers = entry.layers.length ? entry.layers : fallback;
  let fit = 0;
  for (const l of layers) fit += cover[l] ?? 0;
  if (fit <= 0) return 0;
  if (entry.heights) {
    const fade = 6;
    fit *= smoothstep(entry.heights[0] - fade, entry.heights[0] + fade, h) * (1 - smoothstep(entry.heights[1] - fade, entry.heights[1] + fade, h));
  }
  if (entry.slope !== undefined) fit *= 1 - smoothstep(entry.slope - 6, entry.slope, slope);
  return Math.min(fit, 1);
}

/**
 * Picks an entry by how well each fits times how common it is.
 * @param fits Each entry's fit.
 * @param entries The entries (their weights).
 * @param r A random number 0 to 1.
 * @returns The entry's index, or -1 when none fits.
 */
export function pickEntry(fits: ArrayLike<number>, entries: readonly TerrainPropEntry[], r: number): number {
  let total = 0;
  for (let k = 0; k < entries.length; k++) total += fits[k] * entries[k].weight;
  if (total <= 0) return -1;
  let pick = r * total;
  for (let k = 0; k < entries.length; k++) {
    const share = fits[k] * entries[k].weight;
    if (share <= 0) continue;
    pick -= share;
    if (pick < 0) return k;
  }
  for (let k = entries.length - 1; k >= 0; k--) if (fits[k] * entries[k].weight > 0) return k;
  return -1;
}

/**
 * The props of a library as they load. Ask with `get`: null while loading
 * (or when it failed, warned once); `version` changes whenever one arrives,
 * so the behaviour builds its chunks again.
 */
export class PropLibrary {
  /** Changes when a prop finished loading (or failed). */
  version = 0;
  private readonly sets = new Map<string, PropSet | null>();
  private readonly loading = new Map<string, Promise<void>>();

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * The loaded prop of an asset; starts loading it the first time.
   * @param asset `asset://<id>` or a URL of a .prop.bin (not `builtin:`).
   * @returns The prop, or null for now.
   */
  get(asset: string): PropSet | null {
    const known = this.sets.get(asset);
    if (known !== undefined) return known;
    if (!this.loading.has(asset)) {
      const done = Resources.for(this.gl).getProp(asset).then(
        (set) => { this.sets.set(asset, set); },
        (error) => {
          console.warn(`Terrain: the prop ${asset} could not be loaded; it is left out.`, error);
          this.sets.set(asset, null);
        },
      ).finally(() => {
        this.loading.delete(asset);
        this.version++;
      });
      this.loading.set(asset, done);
    }
    return null;
  }

  /**
   * Loads the given props ahead (e.g. before building chunks).
   * @param assets Assets to ask for.
   * @returns Resolves when none of them is loading.
   */
  async ready(assets: string[]): Promise<void> {
    for (const a of assets) if (!a.startsWith(BUILTIN_PROP)) this.get(a);
    await Promise.all(assets.map((a) => this.loading.get(a)));
  }
}

/** A renderer drawing one prop's variant, whose level of detail follows the distance. */
export interface PropDraw {
  entity: SceneEntity;
  renderer: InstancedMeshRendererBehaviour;
  set: PropSet;
  variant: number;
  lod: number;
  count: number;
}

/** How a behaviour draws its props. */
export interface PropDrawOptions {
  name: string;
  /** Wind for props baked with wind (direction x, z, strength, speed), or null. */
  wind: [number, number, number, number] | null;
  /** The behaviour lets them cast shadows (the prop's own `shadows` must agree). */
  shadows: boolean;
  lod: number;
}

/**
 * A transient entity under `parent` with an instanced renderer drawing a prop's variant.
 * @param gl The context.
 * @param parent The behaviour's entity (the instances are in its space).
 * @param set The prop.
 * @param variant Its variant.
 * @param data Packed instances (instancing.ts).
 * @param count How many.
 * @param o How to draw.
 * @returns The draw, not added to a scene yet.
 */
export function makePropDraw(
  gl: WebGL2RenderingContext, parent: SceneEntity, set: PropSet, variant: number, data: Float32Array, count: number, o: PropDrawOptions,
): PropDraw {
  const h = set.header;
  const e = new SceneEntity(o.name);
  e.transient = true;
  e.transform.setParent(parent.transform);
  const r = new InstancedMeshRendererBehaviour(gl);
  r.mesh = new Mesh();
  r.mesh.meshData = propMesh(set, variant, o.lod)!;
  r.prop = true;
  r.propNormalMap = !!set.normal;
  r.alphaCutoff = h.alphaCutoff ?? 0;
  if (h.wind !== 'none' && o.wind) r.wind = o.wind;
  const shader = new LitShader(gl, set.material);
  // One program for every renderer of the same kind: compiled once.
  shader.shareProgram = true;
  r.shader = shader;
  r.castShadows = o.shadows && h.shadows;
  r.enableCullFace = !h.doubleSided;
  r.setInstances(data, count);
  e.addBehaviour(r);
  return { entity: e, renderer: r, set, variant, lod: o.lod, count };
}

/**
 * Moves a draw to the level of detail for a distance (swaps its mesh; the GPU buffers are shared).
 * @param gl The context.
 * @param draw The draw.
 * @param distance Metres from the camera to the nearest of its instances' area.
 * @returns Whether the level changed.
 */
export function setPropLod(gl: WebGL2RenderingContext, draw: PropDraw, distance: number): boolean {
  const lod = propLodAt(draw.set.header, distance);
  if (lod === draw.lod) return false;
  const mesh = propMesh(draw.set, draw.variant, lod);
  if (!mesh) return false;
  draw.lod = lod;
  draw.renderer.mesh.meshData = mesh;
  if (draw.renderer.shader?.initialized) draw.renderer.shader.initBuffers(gl, mesh);
  return true;
}
