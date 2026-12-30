import { PhysicsWorld } from '../physics/physics-world';
import { SceneEntity } from '../entities/entity';
import type { Transform } from '../core/transform';
import { INSTANCE_FLOATS } from '../core/render/instancing';
import { PropSet, PropSets } from '../props/prop-set';
import { PropHull } from '../props/prop-hull';

/** Rocks of one prop and variant: their packed instances, in the terrain's space. */
export interface RockGroup {
  set: PropSet;
  variant: number;
  data: Float32Array;
}

/** The camera moves this far (m) before the rocks around it are looked for again. */
const STEP = 6;

/** Gives the rocks near the camera a collision, and takes it away behind it. */
export class RockColliders {
  private readonly made = new Map<string, SceneEntity>();
  private at: [number, number] | null = null;

  /** @param parent The terrain's entity. */
  constructor(private readonly parent: SceneEntity) {}

  /** How many rocks collide now. */
  get count(): number {
    return this.made.size;
  }

  /** The rocks have changed: they are looked at again. */
  invalidate(): void {
    this.at = null;
  }

  /**
   * Brings them up to date with where the camera is.
   * @param x, z The camera, in the terrain's space.
   * @param reach Metres from it with collisions; 0 for none.
   * @param groups Gives the rocks there are.
   */
  sync(x: number, z: number, reach: number, groups: () => Iterable<RockGroup>): void {
    if (!PhysicsWorld.main || reach <= 0) return this.clear();
    if (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < STEP) return;
    this.at = [x, z];
    const want = new Set<string>();
    for (const { set, variant, data } of groups()) {
      if (set.header.collision.kind === 'none') continue;
      const radius = set.header.footprint.radius;
      for (let i = 0; i < data.length; i += INSTANCE_FLOATS) {
        if (Math.hypot(data[i] - x, data[i + 2] - z) - radius * data[i + 4] > reach) continue;
        const id = `${set.uri}:${variant}:${data[i]},${data[i + 1]},${data[i + 2]}:${data[i + 3]}:${data[i + 4]}`;
        want.add(id);
        if (!this.made.has(id)) this.add(id, set, variant, data, i);
      }
    }
    for (const id of [...this.made.keys()]) if (!want.has(id)) this.remove(id);
  }

  /** Takes them all away. */
  clear(): void {
    for (const id of [...this.made.keys()]) this.remove(id);
    this.at = null;
  }

  private add(id: string, set: PropSet, variant: number, data: Float32Array, i: number): void {
    const collider = PropHull.collider(set.header, PropSets.mesh(set, variant, set.header.levels - 1)?.packedVertices ?? null);
    if (!collider) return;
    const entity = new SceneEntity('Rock collider'), transform: Transform = entity.transform;
    entity.transient = true;
    transform.setParent(this.parent.transform);
    transform.setLocalPosition(data[i], data[i + 1], data[i + 2]);
    // Instances turn the other way round.
    transform.setLocalRotation(0, (-data[i + 3] * 180) / Math.PI, 0);
    transform.setLocalScale(data[i + 4], data[i + 5], data[i + 4]);
    entity.addBehaviour(collider);
    this.parent.scene!.addEntity(entity);
    this.made.set(id, entity);
  }

  private remove(id: string): void {
    const entity = this.made.get(id)!;
    this.made.delete(id);
    this.parent.scene?.removeEntity(entity);
    entity.transform.setParent(null);
  }
}
