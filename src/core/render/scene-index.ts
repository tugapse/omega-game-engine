// An optional index of where a scene's entities are, so that finding what a
// view sees does not test every one. It only leaves out what cannot be seen:
// the tests that follow are the same with it and without it, and so is the
// picture. Off by default: it pays for itself with several thousand entities
// (10 000: about a third less time), not with a few hundred.
import { mat4 } from 'gl-matrix';
import { RendererBehaviour } from '../../behaviours/renderer/renderer-behaviour';
import { SceneEntity } from '../../entities/entity';
import { RenderLayer } from '../../enums/render-layer.enum';
import { LooseTree, TreeItem } from '../spatial/loose-tree';
import { Culling } from './culling';

/**
 * How a scene's entities are indexed.
 * @enum {string}
 */
export enum SpatialIndexMode {
  /** Not at all: every entity is tested. */
  None = 'none',
  /** By where they are over the ground: open worlds. */
  Quadtree = 'quadtree',
  /** By height too: buildings, caves, space. */
  Octree = 'octree',
}

/**
 * What the index knows of an entity, to notice what changes.
 * @interface
 * @extends {TreeItem}
 */
interface Entry extends TreeItem {
  entity: SceneEntity;
  /** Its place in the scene's list. */
  order: number;
  renderer: RendererBehaviour | undefined;
  behaviours: number;
  layer: RenderLayer | undefined;
  meshData: unknown;
  vertices: unknown;
  moved: number;
  /** Not in the tree: it has no known bounds, or they change by themselves. */
  loose: boolean;
}

const bounds = Culling.sphere();

/**
 * A scene's entities, by where they are.
 * Manages spatial indexing of scene entities to optimize rendering queries.
 */
export class SceneIndex {
  /** Which tree, if any. */
  mode = SpatialIndexMode.None;
  /**
   * Frames between updates of the tree for what moved. What left the room its
   * node has is moved at once, whatever the number: it is never lost.
   */
  updateInterval = 10;

  private tree: LooseTree<Entry> | null = null;
  private entries: Entry[] = [];
  private byEntity = new Map<SceneEntity, Entry>();
  private readonly always = new Set<Entry>();
  private readonly waiting = new Set<Entry>();
  private frame = 0;

  /**
   * Whether there is an index.
   * @returns {boolean} True if a spatial index mode other than 'None' is set.
   */
  get enabled(): boolean {
    return this.mode !== SpatialIndexMode.None;
  }

  /**
   * Brings the index up to date with the scene. Once per view, with the
   * matrices up to date, before `query`.
   * @param {readonly SceneEntity[]} objects The scene's entities.
   */
  sync(objects: readonly SceneEntity[]): void {
    if (!this.enabled) {
      if (this.tree) this.clear();
      return;
    }
    const octree = this.mode === SpatialIndexMode.Octree;
    if (this.tree?.octree !== octree) {
      this.clear();
      this.tree = new LooseTree<Entry>(octree);
    }
    this.match(objects);
    for (const e of this.entries) this.check(e);
    if (++this.frame % Math.max(Math.round(this.updateInterval), 1)) return;
    for (const e of this.waiting) this.tree!.place(e);
    this.waiting.clear();
  }

  /**
   * The entities that may be in any of some views, in the scene's order.
   * @param {readonly Float32Array[]} views Six frustum planes per view.
   * @returns {SceneEntity[]} An array of entities potentially visible in the given views, sorted by scene order.
   */
  query(views: readonly Float32Array[]): SceneEntity[] {
    const found = [...this.always];
    this.tree?.query(views, (e) => found.push(e));
    return found.sort((a, b) => a.order - b.order).map((e) => e.entity);
  }

  /**
   * The same, for light views.
   * @param {readonly { matrix: mat4 }[]} views The views containing light matrices.
   * @returns {SceneEntity[]} An array of entities potentially visible in the light views.
   */
  queryLights(views: readonly { matrix: mat4 }[]): SceneEntity[] {
    return this.query(views.map((v) => {
      const planes = new Float32Array(24);
      Culling.frustumPlanes(v.matrix, planes);
      return planes;
    }));
  }

  /**
   * What a scene saves.
   * @returns {{ mode: SpatialIndexMode; updateInterval: number }} The serialization data for the index configuration.
   */
  toJson(): { mode: SpatialIndexMode; updateInterval: number } {
    return { mode: this.mode, updateInterval: this.updateInterval };
  }

  /**
   * Reads what a scene saved; scenes from before have no index.
   * @param {{ mode?: unknown; updateInterval?: unknown } | undefined} json The deserialized configuration object.
   */
  fromJson(json: { mode?: unknown; updateInterval?: unknown } | undefined): void {
    this.mode = Object.values(SpatialIndexMode).find((m) => m === json?.mode) ?? SpatialIndexMode.None;
    this.updateInterval = typeof json?.updateInterval === 'number' && json.updateInterval >= 1 ? json.updateInterval : 10;
  }

  /**
   * Clears all internal state of the index, resetting the tree and entity tracking.
   */
  private clear(): void {
    this.tree = null;
    this.entries = [];
    this.byEntity.clear();
    this.always.clear();
    this.waiting.clear();
  }

  /**
   * One entry per entity, in the same order: hosts change the scene's list directly.
   * Rebuilds or updates the internal entry list based on the provided scene objects.
   * @param {readonly SceneEntity[]} objects The current list of scene entities.
   */
  private match(objects: readonly SceneEntity[]): void {
    const entries = this.entries;
    let same = entries.length === objects.length;
    for (let i = 0; same && i < entries.length; i++) same = entries[i].entity === objects[i];
    if (same) return;
    const kept = new Map<SceneEntity, Entry>();
    this.entries = objects.map((entity, order) => {
      const e = this.byEntity.get(entity) ?? {
        entity, order, renderer: undefined, behaviours: -1, layer: undefined, meshData: null, vertices: null, moved: -1, loose: false, x: 0, y: 0, z: 0, radius: 0, node: null,
      };
      e.order = order;
      kept.set(entity, e);
      return e;
    });
    for (const [entity, e] of this.byEntity) if (!kept.has(entity)) this.drop(e);
    this.byEntity = kept;
  }

  /**
   * Notices what changed in an entity, and keeps it where it can be found.
   * Checks entity state (behaviours, renderer, transform) against the stored entry data.
   * @param {Entry} e The entry to check.
   */
  private check(e: Entry): void {
    const { entity } = e, r = e.renderer;
    if (e.behaviours !== entity.behaviours.length || (r && (r.parent !== entity || !entity.behaviours.includes(r)))) {
      e.behaviours = entity.behaviours.length;
      e.renderer = entity.getBehaviour(RendererBehaviour);
      e.moved = -1;
    }
    const renderer = e.renderer;
    if (!renderer) return this.drop(e);
    const meshData = renderer.mesh?.meshData, vertices = meshData?.vertices, transform = entity.transform;
    const same = e.moved === transform.version && e.meshData === meshData && e.vertices === vertices && e.layer === renderer.renderLayer;
    // Without bounds yet (a mesh still loading): asked again until it has them.
    if (same && !(e.loose && !e.radius)) return;
    const reshaped = e.meshData !== meshData || e.vertices !== vertices;
    e.moved = transform.version;
    e.meshData = meshData;
    e.vertices = vertices;
    e.layer = renderer.renderLayer;
    // Bounds worked out some other way (instances, poses, a terrain) may change
    // with nothing to tell; the sky is everywhere.
    const plain = renderer.worldBounds === RendererBehaviour.prototype.worldBounds && e.layer !== RenderLayer.SKYBOX;
    if (!plain || !renderer.worldBounds(bounds)) {
      this.drop(e);
      e.loose = true;
      e.radius = plain ? 0 : 1;
      this.always.add(e);
      return;
    }
    [e.x, e.y, e.z] = bounds.center;
    e.radius = bounds.radius;
    if (e.loose) {
      e.loose = false;
      this.always.delete(e);
    }
    if (!reshaped && this.tree!.stays(e)) {
      this.waiting.add(e);
      return;
    }
    this.waiting.delete(e);
    this.tree!.place(e);
  }

  /**
   * Removes an entry from the spatial tree and tracking sets.
   * @param {Entry} e The entry to drop.
   */
  private drop(e: Entry): void {
    this.tree?.remove(e);
    this.always.delete(e);
    this.waiting.delete(e);
    e.loose = false;
  }
}