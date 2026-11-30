// Small stones on the ground, near the camera: tiles around it like the
// grass's, each a few instanced rock meshes, thinning out with distance. They
// lie on the layers they suit (and as the biomes let plants grow), on ground
// not too steep and above the water, and where they are painted (the
// terrain's 'stones' plant channel); `autoFill` off leaves only the painted. No shadows and no collision: they are
// there to be looked at.
import { vec3 } from 'gl-matrix';
import { biomeCover } from './terrain-biomes';
import { Camera } from '../entities/camera';
import { paintedFit, plantChannelIndex, TerrainGrid } from './terrain-data';
import { Color } from '../core/color';
import { EngineQuality } from '../core/render/engine-quality';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { grassFalloff } from './terrain-grass';
import { INSTANCE_FLOATS, packInstance } from '../core/render/instancing';
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { Mesh, MeshData } from '../core/mesh';
import { Noise2D, seededRandom } from './terrain-noise';
import { SceneEntity } from '../entities/entity';
import { TerrainBehaviour } from './terrain-behaviour';
import { rockVariants } from './terrain-rock-mesh';

export interface PebbleOptions {
  seed: number;
  /** Stones a square metre where the ground suits them fully. */
  density: number;
  /** The layers (indices) they lie on. */
  layers: number[];
  /** Smallest and largest (m across); small ones are the more common. */
  size: [number, number];
  /** Steepest ground they lie on (degrees), thinning over the 8° below. */
  maxSlope: number;
  /** 0 an even spread to 1 clear patches. */
  clusters: number;
  /** The water's level (terrain space), or null: none under it. */
  water: number | null;
  /** How much lighter or darker each stone is (0 to 1). */
  variation: number;
  /** How many rock meshes they are spread over. */
  variants: number;
  /** Also where the layers say (true), or only where painted (false). */
  fill: boolean;
}

/** The terrain's plant channel stones are painted on. */
export const STONES_CHANNEL = plantChannelIndex('stones');

export const DEFAULT_PEBBLES: PebbleOptions = {
  seed: 1, density: 1.2, layers: [], size: [0.06, 0.3], maxSlope: 40, clusters: 0.5, water: null, variation: 0.5, variants: 3, fill: true,
};

/** What a tile's stones read from the terrain: what the ground is and its slope. */
export interface PebbleGround {
  grid: TerrainGrid;
  /** Each layer's weight at a terrain-space point (with the biomes' thinning). */
  cover(x: number, z: number, out: Float32Array): Float32Array;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * The stones of the tile of `size` m at (tx, tz) (in tiles), one instance
 * list per rock mesh, each in a random order (so the first n spread over the
 * tile). The same tile and numbers always give the same stones, and a lower
 * density only takes some away.
 */
export function pebbleTile(ground: PebbleGround, tx: number, tz: number, size: number, options: Partial<PebbleOptions> = {}): { data: Float32Array; count: number }[] {
  const o = { ...DEFAULT_PEBBLES, ...options };
  const variants = Math.max(1, Math.round(o.variants));
  const random = seededRandom((o.seed * 2246822519) ^ (tx * 3266489917) ^ (tz * 668265263));
  const patches = new Noise2D(o.seed * 31 + 5);
  const step = 1 / Math.sqrt(Math.max(o.density, 1e-3));
  const cells = Math.max(1, Math.round(size / step));
  const cell = size / cells;
  const out = Array.from({ length: variants }, () => ({ data: new Float32Array(cells * cells * INSTANCE_FLOATS), count: 0 }));
  const weights = new Float32Array(8), normal = vec3.create();
  const [lo, hi] = o.size;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      // Every candidate draws the same numbers, kept or not.
      const r0 = random(), r1 = random(), r2 = random(), r3 = random(), r4 = random(), r5 = random(), r6 = random(), r7 = random();
      const x = tx * size + (i + r1) * cell, z = tz * size + (j + r2) * cell;
      const [cx, cz] = ground.grid.cellAt(x, z);
      const c = ground.grid.get(cx, cz);
      if (!c || c.holeAtLocal(x - c.originX, z - c.originZ)) continue;
      const h = c.heightAtLocal(x - c.originX, z - c.originZ);
      if (o.water !== null && h < o.water + 0.05) continue;
      const painted = c.plantsAtLocal(x - c.originX, z - c.originZ, STONES_CHANNEL);
      let fit = 0;
      if (o.fill && o.layers.length) {
        ground.cover(x, z, weights);
        for (const l of o.layers) fit += weights[l] ?? 0;
      }
      if (fit <= 0 && painted <= 0) continue;
      const n = ground.grid.normalAt(x, z, normal as any);
      const slope = n ? Math.acos(Math.min(Math.max(n[1], 0), 1)) * 180 / Math.PI : 0;
      const flat = 1 - smoothstep(o.maxSlope - 8, o.maxSlope, slope);
      fit = Math.min(fit, 1) * flat;
      // Painted in (towards 1, whatever the layers) or out (towards -1) by hand; the slope and the patches still thin them.
      fit = paintedFit(fit, painted) * (painted > 0 ? flat : 1);
      if (o.clusters > 0) {
        const p = Math.min(Math.max(0.5 + patches.get(x / 9, z / 9) * 1.3, 0), 1);
        fit *= 1 - o.clusters + o.clusters * p * 1.6;
      }
      if (r0 >= Math.min(fit, 1)) continue;
      // Small ones are the more common.
      const across = lo + (hi - lo) * Math.pow(r3, 2.2);
      const tall = across * (0.45 + r4 * 0.35);
      const v = out[Math.min(Math.floor(r5 * variants), variants - 1)];
      // Sunk by a third of its height, so it never floats on a slope.
      packInstance(v.data, v.count++, x, h - tall * 0.3, z, r6 * Math.PI * 2, across, tall, 0.5 + (r7 - 0.5) * o.variation, 0);
    }
  }
  const tmp = new Float32Array(INSTANCE_FLOATS);
  for (const v of out) {
    for (let i = v.count - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      tmp.set(v.data.subarray(i * INSTANCE_FLOATS, (i + 1) * INSTANCE_FLOATS));
      v.data.copyWithin(i * INSTANCE_FLOATS, k * INSTANCE_FLOATS, (k + 1) * INSTANCE_FLOATS);
      v.data.set(tmp, k * INSTANCE_FLOATS);
    }
  }
  return out;
}

/** The layers stones suit by default: the terrain's dirt, gravel and rock ones. */
export function stonyLayers(terrain: TerrainBehaviour): number[] {
  return terrain.material.layers.map((l, i) => (['dirt', 'gravel', 'rock'].includes(l.ground) ? i : -1)).filter((i) => i >= 0);
}

interface PebbleTile { key: string; parts: { entity: SceneEntity; renderer: InstancedMeshRendererBehaviour; count: number }[] }

/** Small stones on the terrain of its entity, near the camera (see the top of the file). */
export class TerrainPebblesBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainPebblesBehaviour';

  static override instanciate(gl: WebGL2RenderingContext): TerrainPebblesBehaviour {
    return new TerrainPebblesBehaviour(gl);
  }

  seed = DEFAULT_PEBBLES.seed;
  density = DEFAULT_PEBBLES.density;
  layers: number[] = [];
  size: [number, number] = [...DEFAULT_PEBBLES.size];
  maxSlope = DEFAULT_PEBBLES.maxSlope;
  clusters = DEFAULT_PEBBLES.clusters;
  water: number | null = null;
  variation = DEFAULT_PEBBLES.variation;
  /** Also where the layers say (true), or only where painted (false). */
  autoFill = DEFAULT_PEBBLES.fill;
  /** The stones' colour (0 to 1). */
  color: [number, number, number] = [0.36, 0.34, 0.31];
  /** Metres from the camera with stones; they thin out towards it. */
  radius = 35;
  /** A tile's side (m). */
  tile = 16;
  /** Tiles made a frame. */
  perFrame = 1;
  /** Waits for a stroke to end before making the tiles it changed. */
  holdDuringStrokes = true;

  private readonly tiles = new Map<string, PebbleTile>();
  private meshes: MeshData[] = [];
  private material: LitMaterial | null = null;
  private looks = '';
  private version = 0;

  constructor(public gl: WebGL2RenderingContext) {
    super();
    this._serializationIgnoreKeys.push('gl', 'tiles', 'meshes', 'material', 'looks', 'version');
  }

  get terrain(): TerrainBehaviour | undefined {
    return this.parent?.getBehaviour(TerrainBehaviour) ?? undefined;
  }

  /** Saved with the scene: the numbers and the lists. */
  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), layers: [...this.layers], size: [...this.size], color: [...this.color] };
  }

  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { layers, size, color, ...rest } = jsonObject as { layers?: number[]; size?: number[]; color?: number[] } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    if (Array.isArray(layers)) this.layers = layers.filter((v) => typeof v === 'number');
    if (Array.isArray(size) && size.length === 2) this.size = [size[0], size[1]];
    if (Array.isArray(color) && color.length === 3) this.color = [color[0], color[1], color[2]];
  }

  /** Stones drawn now. */
  get drawn(): number {
    let n = 0;
    for (const t of this.tiles.values()) for (const p of t.parts) n += p.renderer.instancesDrawn;
    return n;
  }

  /** Makes every tile again. */
  rebuild(): void {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    this.version++;
  }

  override update(elapsed: number): void {
    super.update(elapsed);
    this.refresh();
  }

  /** Makes, thins and drops tiles around the camera (call it yourself when the entity is not updated). */
  refresh(): void {
    const terrain = this.terrain, scene = this.parent?.scene;
    if (!terrain || !scene) return;
    const eye = Camera.mainCamera?.transform.worldPosition;
    if (!eye) return;
    this.resolveLooks();
    const local = terrain.toLocal(eye);
    const ground = terrain.grid.heightAt(local[0], local[2]) ?? local[1];
    const above = Math.max(0, local[1] - ground);
    // The grass's quality multipliers (no key of their own yet).
    const radius = EngineQuality.scale(this.radius, 'grassRadius');
    const density = EngineQuality.scale(this.density, 'grassDensity');
    const reach = Math.sqrt(Math.max(0, radius * radius - above * above));
    const size = this.tile, hold = this.holdDuringStrokes && terrain.history.isOpen;
    const numbers = `${this.seed}:${density}:${this.layers.join(',')}:${this.size.join(',')}:${this.maxSlope}:${this.clusters}:${this.water}:${this.variation}:${this.autoFill}:${this.version}:${this.looks}`;
    const want = new Set<string>();
    let made = 0;
    if (density > 0 && reach > 0) {
      const t0x = Math.floor((local[0] - reach) / size), t1x = Math.floor((local[0] + reach) / size);
      const t0z = Math.floor((local[2] - reach) / size), t1z = Math.floor((local[2] + reach) / size);
      const order: [number, number, number][] = [];
      for (let tz = t0z; tz <= t1z; tz++) {
        for (let tx = t0x; tx <= t1x; tx++) {
          const d = Math.hypot((tx + 0.5) * size - local[0], (tz + 0.5) * size - local[2]) - size * 0.7071;
          if (d < reach) order.push([tx, tz, Math.max(0, d)]);
        }
      }
      order.sort((a, b) => a[2] - b[2]);
      for (const [tx, tz, d] of order) {
        const id = `${tx},${tz}`;
        const [cx, cz] = terrain.grid.cellAt((tx + 0.5) * size, (tz + 0.5) * size);
        const chunk = terrain.grid.get(cx, cz);
        if (!chunk) continue;
        want.add(id);
        const key = `${chunk.heightVersion}:${chunk.splatVersion}:${chunk.plantsVersion}:${chunk.biomeVersion}:${numbers}`;
        let tile = this.tiles.get(id);
        if ((!tile || tile.key !== key) && !hold && made < this.perFrame) {
          made++;
          if (tile) this.drop(tile);
          tile = this.make(terrain, tx, tz, key, density);
          this.tiles.set(id, tile);
        }
        if (tile) {
          const f = grassFalloff(Math.hypot(d, above), radius, 0.1);
          for (const p of tile.parts) p.renderer.drawCount = Math.round(p.count * f);
        }
      }
    }
    for (const [id, t] of this.tiles) {
      if (want.has(id)) continue;
      this.drop(t);
      this.tiles.delete(id);
    }
  }

  override destroy(): void {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    super.destroy();
  }

  /** The meshes and the material, made again only when the colour changed. */
  private resolveLooks(): void {
    const key = this.color.join(',');
    if (key === this.looks && this.material) return;
    this.looks = key;
    if (!this.meshes.length) this.meshes = rockVariants(DEFAULT_PEBBLES.variants, { seed: 11, detail: 1, lumps: 0.22, chips: 0.08, flatBottom: 0.4 });
    const m = new LitMaterial();
    m.color = new Color(this.color[0], this.color[1], this.color[2], 1);
    m.specularStrength = 0.08;
    m.roughness = 0.85;
    this.material = m;
  }

  private make(terrain: TerrainBehaviour, tx: number, tz: number, key: string, density: number): PebbleTile {
    const groups = pebbleTile({ grid: terrain.grid, cover: (x, z, out) => biomeCover(terrain, x, z, out, 'grass') }, tx, tz, this.tile, {
      seed: this.seed, density, layers: this.layers, size: this.size, maxSlope: this.maxSlope, clusters: this.clusters,
      water: this.water, variation: this.variation, variants: this.meshes.length, fill: this.autoFill,
    });
    const parts: PebbleTile['parts'] = [];
    groups.forEach((g, k) => {
      if (!g.count) return;
      const e = new SceneEntity(`Pebbles ${tx},${tz}`);
      e.transient = true;
      e.transform.setParent(this.transform);
      const r = new InstancedMeshRendererBehaviour(this.gl);
      r.mesh = new Mesh();
      r.mesh.meshData = this.meshes[k];
      const shader = new LitShader(this.gl, this.material!);
      shader.shareProgram = true;
      r.shader = shader;
      r.castShadows = false;
      r.setInstances(g.data, g.count);
      e.addBehaviour(r);
      this.parent!.scene!.addEntity(e);
      parts.push({ entity: e, renderer: r, count: g.count });
    });
    return { key, parts };
  }

  private drop(t: PebbleTile): void {
    for (const p of t.parts) {
      this.parent?.scene?.removeEntity(p.entity);
      p.entity.transform.setParent(null);
    }
  }
}
