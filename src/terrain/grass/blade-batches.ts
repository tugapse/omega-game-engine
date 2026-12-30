// The tufts of blades of all the tiles in sight, drawn together: one draw for each
// mesh and look, however many tiles have them. Before each view its tiles are culled
// and their tufts copied one after the other, the nearest first; nothing is copied
// while a view goes on seeing the same tufts.
import { vec3 } from 'gl-matrix';
import { InstancedMeshRendererBehaviour } from '../../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Mesh } from '../../core/mesh';
import { Culling, Sphere } from '../../core/render/culling';
import { BLADE_INSTANCES, INSTANCE_FLOATS, InstanceLayout } from '../../core/render/instancing';
import { SceneEntity } from '../../entities/entity';
import type { GrassHost, GrassLevel, TuftLook } from './grass-parts';

/** The colour of the ground (linear), and how much it changes over large patches. */
export type GroundColor = [number, number, number, number];

/** The tufts of a tile in a batch. */
export interface BladePatch {
  /** Packed (`Instancing.pack`), in a random order: fewer of them are the first ones. */
  readonly data: Float32Array;
  /** Around them, in the terrain's space. */
  readonly bounds: Sphere;
  /** How many to draw now. */
  count: number;
  ground: GroundColor;
}

/** Tiles are sorted by steps of this many metres: a finer order would copy them again at every step of the camera. */
const SORT_STEP = 6;

const world = Culling.sphere();

/** One mesh of one look, for every tile. */
export class BladeBatch extends InstancedMeshRendererBehaviour {
  protected override _className = 'BladeBatch';
  private readonly patches = new Set<BladePatch>();
  private packed = new Float32Array(0);
  /** What was copied last: the patches, how many tufts of each and their ground. */
  private copied: unknown[] = [];

  constructor(host: GrassHost, readonly level: GrassLevel, readonly look: TuftLook, readonly edge: readonly [number, number]) {
    super(host.gl);
    this._serializationIgnoreKeys.push('patches', 'packed', 'copied', 'level', 'look', 'edge');
    this.statsGroup = 'grass';
    this.castShadows = false;
    level.mesh.sharesBuffers = true;
    this.mesh = new Mesh();
    this.mesh.meshData = level.mesh;
    look.wear(host, this);
    this.blades = { range: [level.from, level.to], edge: [edge[0], edge[1]], dry: look.dry };
  }

  /** Each tuft has its ground's colour with it. */
  protected override get layout(): InstanceLayout {
    return BLADE_INSTANCES;
  }

  get isUnused(): boolean {
    return !this.patches.size;
  }

  add(patch: BladePatch): void {
    this.patches.add(patch);
  }

  remove(patch: BladePatch): void {
    this.patches.delete(patch);
  }

  override prepareView(planes: Float32Array, eye: vec3): void {
    const model = this.parent.transform.modelMatrix, seen: { patch: BladePatch; step: number }[] = [];
    for (const patch of this.patches) {
      if (!patch.count) continue;
      Culling.transformSphere(world, patch.bounds, model);
      if (!Culling.sphereInFrustum(planes, world.center, world.radius)) continue;
      seen.push({ patch, step: Math.floor(Math.max(0, vec3.distance(world.center, eye) - world.radius) / SORT_STEP) });
    }
    // Those equally far stay in the order they came.
    seen.sort((a, b) => a.step - b.step);
    this.copy(seen.map((s) => s.patch));
  }

  private copy(patches: BladePatch[]): void {
    const now = patches.flatMap((p) => [p, p.count, p.ground]);
    if (now.length === this.copied.length && now.every((v, i) => v === this.copied[i])) return;
    this.copied = now;
    const { floats } = this.layout, total = patches.reduce((n, p) => n + p.count, 0);
    if (this.packed.length < total * floats) this.packed = new Float32Array(Math.ceil(total * floats * 1.25));
    const out = this.packed;
    let k = 0;
    for (const { data, count, ground } of patches) {
      for (let i = 0; i < count * INSTANCE_FLOATS; i += INSTANCE_FLOATS, k += floats) {
        for (let f = 0; f < INSTANCE_FLOATS; f++) out[k + f] = data[i + f];
        for (let f = 0; f < 4; f++) out[k + INSTANCE_FLOATS + f] = ground[f];
      }
    }
    this.setInstances(out, total, BladeBatch.around(patches));
  }

  /** Around them all, with its middle in the nearest: draws are sorted by it. */
  private static around(patches: BladePatch[]): Sphere {
    const sphere = Culling.sphere();
    if (!patches.length) return sphere;
    vec3.copy(sphere.center, patches[0].bounds.center);
    for (const { bounds } of patches) sphere.radius = Math.max(sphere.radius, vec3.distance(sphere.center, bounds.center) + bounds.radius);
    return sphere;
  }
}

/** The batches of a grass, made as its tiles ask for them and gone with the last tile that uses them. */
export class BladeBatches {
  private readonly batches = new Set<BladeBatch>();

  /** Draws a patch with a mesh and a look from now on. */
  add(host: GrassHost, level: GrassLevel, look: TuftLook, edge: readonly [number, number], patch: BladePatch): BladeBatch {
    const batch = this.find(level, look, edge) ?? this.make(host, level, look, edge);
    batch.add(patch);
    return batch;
  }

  /** Stops drawing a patch. */
  remove(batch: BladeBatch, patch: BladePatch): void {
    batch.remove(patch);
    if (!batch.isUnused) return;
    this.batches.delete(batch);
    const entity = batch.parent;
    entity.scene?.removeEntity(entity);
    entity.transform.setParent(null);
  }

  get size(): number {
    return this.batches.size;
  }

  private find(level: GrassLevel, look: TuftLook, edge: readonly [number, number]): BladeBatch | undefined {
    for (const b of this.batches) {
      if (b.level.mesh === level.mesh && b.look.source === look.source && b.level.from === level.from && b.level.to === level.to && b.edge[0] === edge[0] && b.edge[1] === edge[1]) return b;
    }
    return undefined;
  }

  private make(host: GrassHost, level: GrassLevel, look: TuftLook, edge: readonly [number, number]): BladeBatch {
    const entity = new SceneEntity('Grass'), batch = new BladeBatch(host, level, look, edge);
    entity.transient = true;
    entity.transform.setParent(host.parent.transform);
    entity.addBehaviour(batch);
    host.parent.scene!.addEntity(entity);
    this.batches.add(batch);
    return batch;
  }
}
