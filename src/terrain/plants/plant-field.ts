// The plants of a terrain, ready to draw: their cells in a quadtree, and one
// batch per look and level of detail. Before each view is drawn, only the
// cells it sees are walked, and their plants copied into the batches; the same
// for what the lights' views reach, with coarser meshes. Nothing is copied
// while a view keeps seeing the same cells at the same levels.
import { mat4, vec3 } from 'gl-matrix';
import { Boxes, QuadTree } from '../../core/spatial';
import { SceneEntity } from '../../entities/entity';
import { BatchOwner, BatchUse, PlantBatch } from './plant-batch';
import { PlantCell } from './plant-cells';
import { PlantGroup, PlantGroups } from './plant-group';

/**
 * @interface PlantFieldOptions
 * @description Configuration options for how a field's plants are drawn.
 */
export interface PlantFieldOptions {
  /**
   * @property {boolean} castShadows
   * @description Whether the plants should cast shadows.
   */
  castShadows: boolean;
  /**
   * @property {number} shadowCoarser
   * @description Levels of detail the shadows are coarser than the view.
   */
  shadowCoarser: number;
  /**
   * @property {number} drawDistance
   * @description No plants beyond this distance (m); they thin out over its last quarter. 0: no limit.
   */
  drawDistance: number;
}

/**
 * @interface Looks
 * @description Holds the drawing context for a specific group's perspective (view or shadow).
 */
interface Looks {
  group: PlantGroup;
  entities: SceneEntity[];
  view: PlantBatch[];
  shadows: PlantBatch[];
}

/**
 * @interface Pick
 * @description Represents a selection of plants from a cell to be copied into a batch.
 */
interface Pick {
  cell: PlantCell;
  data: Float32Array;
  count: number;
  batch: PlantBatch;
}

// Nearer cells are drawn first, sorted by steps of this many metres: a finer
// order would fill the batches again at every step of the camera.
const SORT_STEP = 32;

/** Thinning goes by this many steps, for the same reason. */
const THIN_STEPS = 12;

/**
 * @class PlantField
 * @description Manages the drawing of plants across a terrain chunk, handling spatial queries,
 * level of detail, and batching for rendering views and shadows.
 * @implements {BatchOwner}
 */
export class PlantField implements BatchOwner {
  readonly options: PlantFieldOptions = { castShadows: true, shadowCoarser: 1, drawDistance: 0 };
  private readonly cells = new Map<string, PlantCell[]>();
  private readonly looks = new Map<string, Looks>();
  private tree: QuadTree<PlantCell> | null = null;
  private readonly last: Record<BatchUse, number[]> = { view: [], shadows: [] };
  private readonly asked: Record<BatchUse, number[]> = { view: [], shadows: [] };

  /**
   * @constructor
   * @param {WebGL2RenderingContext} gl The WebGL context.
   * @param {SceneEntity} terrain The terrain's entity; batches are its transient children.
   * @param {string} [statsGroup='plants'] What its draws are counted as.
   */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly terrain: SceneEntity, private readonly statsGroup = 'plants') {}

  /**
   * @getter drawn
   * @description Returns the total number of plants drawn in the last frame across all views.
   * @returns {number} The total count of drawn plants.
   */
  get drawn(): number {
    let n = 0;
    for (const l of this.looks.values()) for (const b of l.view) n += b.instanceTotal;
    return n;
  }

  /**
   * @getter batches
   * @description Returns all active PlantBatch instances managed by this field for testing and statistics.
   * @returns {PlantBatch[]} An array of all managed batches.
   */
  get batches(): PlantBatch[] {
    return [...this.looks.values()].flatMap((l) => [...l.view, ...l.shadows]);
  }

  /**
   * @method set
   * @description Gives a chunk its plants, replacing any previous set.
   * @param {string} chunk The chunk's key.
   * @param {PlantCell[]} cells Its cells; pass an empty array to clear it.
   * @returns {void}
   */
  set(chunk: string, cells: PlantCell[]): void {
    if (cells.length) this.cells.set(chunk, cells);
    else if (!this.cells.delete(chunk)) return;
    for (const c of cells) for (const p of c.parts) this.look(p.group);
    this.tree = null;
  }

  /**
   * @method has
   * @description Checks if a specific chunk currently contains plant data.
   * @param {string} chunk The chunk key to check.
   * @returns {boolean} True if the chunk has plants, false otherwise.
   */
  has(chunk: string): boolean {
    return this.cells.has(chunk);
  }

  /**
   * @method settle
   * @description Rebuilds the quadtree based on current cell data and cleans up any 'Looks' (drawing contexts)
   * for plant groups that no longer exist in the current cell data. This should not be called during drawing.
   * @returns {void}
   */
  settle(): void {
    if (this.tree) return;
    this.plant();
    const used = new Set<string>();
    for (const cells of this.cells.values()) for (const c of cells) for (const p of c.parts) used.add(p.group.key);
    for (const key of [...this.looks.keys()]) if (!used.has(key)) this.dropLook(key);
  }

  /**
   * @method prepareView
   * @description Prepares the view batches by querying the spatial structure based on the provided view planes and camera position.
   * @param {Float32Array} planes The view projection planes.
   * @param {vec3} eye The camera's eye position.
   * @returns {void}
   */
  prepareView(planes: Float32Array, eye: vec3): void {
    this.prepare('view', [planes], eye);
  }

  /**
   * @method prepareShadows
   * @description Prepares the shadow batches by querying the spatial structure based on light view planes.
   * @param {readonly Float32Array[]} views An array of light view planes.
   * @param {vec3} eye The camera's eye position (used for context, though less critical for shadows).
   * @returns {void}
   */
  prepareShadows(views: readonly Float32Array[], eye: vec3): void {
    this.prepare('shadows', this.options.castShadows ? views : [], eye);
  }

  /**
   * @method destroy
   * @description Clears all stored cell data, resets the quadtree, and removes all associated transient drawing entities.
   * @returns {void}
   */
  destroy(): void {
    this.cells.clear();
    this.tree = null;
    for (const key of [...this.looks.keys()]) this.dropLook(key);
  }

  /**
   * @private
   * @method prepare
   * @description Core preparation logic. Checks if the current view/shadow parameters have changed since the last frame. If so, it queries the spatial structure, updates batches, and records the state.
   * @param {BatchUse} use The type of preparation ('view' or 'shadows').
   * @param {readonly Float32Array[]} views The view/shadow projection matrices/planes.
   * @param {vec3} eye The camera's eye position.
   * @returns {void}
   */
  private prepare(use: BatchUse, views: readonly Float32Array[], eye: vec3): void {
    const model = this.terrain.transform.modelMatrix, o = this.options;
    if (!this.tree) this.plant();
    const asked = [o.castShadows ? 1 : 0, o.shadowCoarser, o.drawDistance, eye[0], eye[1], eye[2], ...model];
    for (const v of views) for (let i = 0; i < 24; i++) asked.push(v[i]);
    if (PlantField.same(asked, this.asked[use])) return;
    this.asked[use] = asked;

    const picks = this.pick(use, views.map((v) => Boxes.toModelSpace(v, model, new Float32Array(24))), this.toLocal(eye));
    const signature = picks.flatMap((p) => [p.cell.id, p.batch.serial, p.count]);
    if (PlantField.same(signature, this.last[use])) return;
    this.last[use] = signature;

    const totals = new Map<PlantBatch, number>();
    for (const p of picks) totals.set(p.batch, (totals.get(p.batch) ?? 0) + p.count);
    for (const l of this.looks.values()) for (const b of l[use]) b.begin(totals.get(b) ?? 0);
    for (const p of picks) p.batch.add(p.data, p.count, p.cell.box);
    for (const l of this.looks.values()) for (const b of l[use]) b.end();
  }

  /**
   * @private
   * @method pick
   * @description Queries the quadtree to find visible cells, calculates distance-based sharing, and determines which batches to populate for the given view.
   * @param {BatchUse} use The type of preparation ('view' or 'shadows').
   * @param {Float32Array[]} views The view matrices transformed into model space.
   * @param {vec3} eye The camera's eye position in local terrain space.
   * @returns {Pick[]} An array of plant selections ready for batching.
   */
  private pick(use: BatchUse, views: Float32Array[], eye: vec3): Pick[] {
    // Distances are in metres, the cells in the terrain's space.
    const model = this.terrain.transform.modelMatrix, scale = Math.hypot(model[0], model[1], model[2]) || 1;
    const found: { cell: PlantCell; distance: number }[] = [];
    this.tree!.query(views, (cell) => {
      const distance = Boxes.distance(cell.box, eye[0], eye[1], eye[2]) * scale;
      if (this.share(distance) > 0) found.push({ cell, distance });
    });
    const step = (d: number) => Math.floor(d / SORT_STEP);
    found.sort((a, b) => step(a.distance) - step(b.distance) || a.cell.id - b.cell.id);
    const picks: Pick[] = [];
    let levels: number[] = [];
    for (const { cell, distance } of found) {
      const share = this.share(distance), reach = Boxes.reach(cell.box, eye[0], eye[1], eye[2]) * scale;
      for (const { group, data, count } of cell.parts) {
        if (use === 'shadows' && !group.shadows) continue;
        const batches = this.looks.get(group.key)![use];
        if (use === 'shadows') levels = [PlantGroups.shadowLevel(group, distance, this.options.shadowCoarser)];
        else PlantGroups.levels(group, distance, reach, levels);
        for (const level of levels) picks.push({ cell, data, count: Math.ceil(count * share), batch: batches[level] });
      }
    }
    return picks;
  }

  /**
   * @private
   * @method share
   * @description Calculates the proportion of plants to draw based on distance relative to the draw distance, implementing thinning.
   * @param {number} distance The distance of the cell from the viewer.
   * @returns {number} A value between 0 and 1 representing the draw share.
   */
  private share(distance: number): number {
    const far = this.options.drawDistance;
    if (far <= 0) return 1;
    const t = (far - distance) / (far * 0.25);
    return Math.min(Math.max(Math.ceil(t * THIN_STEPS) / THIN_STEPS, 0), 1);
  }

  /**
   * @private
   * @method toLocal
   * @description Transforms a world-space eye position into the local coordinate system of the terrain entity.
   * @param {vec3} eye The eye position in world space.
   * @returns {vec3} The eye position in local terrain space.
   */
  private toLocal(eye: vec3): vec3 {
    const inverse = mat4.invert(mat4.create(), this.terrain.transform.modelMatrix);
    return inverse ? vec3.transformMat4(vec3.create(), eye, inverse) : vec3.clone(eye);
  }

  /**
   * @private
   * @method plant
   * @description Builds the QuadTree structure using all currently stored plant cells. Resets tracking arrays.
   * @returns {void}
   */
  private plant(): void {
    this.tree = new QuadTree([...this.cells.values()].flat());
    this.asked.view = [];
    this.asked.shadows = [];
  }

  /**
   * @private
   * @method look
   * @description Initializes a 'Look' context for a specific PlantGroup if it doesn't exist, creating necessary view and shadow batches.
   * @param {PlantGroup} group The group whose drawing context needs to be established.
   * @returns {void}
   */
  private look(group: PlantGroup): void {
    if (this.looks.has(group.key)) return;
    const l: Looks = { group, entities: [], view: [], shadows: [] };
    group.levels.forEach((_, level) => {
      l.view.push(this.batch(l, 'view', level));
      if (group.shadows) l.shadows.push(this.batch(l, 'shadows', level));
    });
    this.looks.set(group.key, l);
  }

  /**
   * @private
   * @method batch
   * @description Creates and registers a new transient SceneEntity containing a PlantBatch for a specific look, use, and level.
   * @param {Looks} l The look context to associate the batch with.
   * @param {BatchUse} use The type of batch ('view' or 'shadows').
   * @param {number} level The level of detail for the batch.
   * @returns {PlantBatch} The newly created and registered batch.
   */
  private batch(l: Looks, use: BatchUse, level: number): PlantBatch {
    const e = new SceneEntity(`Plants ${l.group.key} ${use} ${level}`);
    e.transient = true;
    e.transform.setParent(this.terrain.transform);
    const b = new PlantBatch(this.gl, this, use, l.group, level);
    b.statsGroup = this.statsGroup;
    e.addBehaviour(b);
    this.terrain.scene?.addEntity(e);
    l.entities.push(e);
    return b;
  }

  /**
   * @private
   * @method dropLook
   * @description Removes all transient entities associated with a specific PlantGroup key from the scene and deletes the look context.
   * @param {string} key The key of the PlantGroup to drop.
   * @returns {void}
   */
  private dropLook(key: string): void {
    for (const e of this.looks.get(key)?.entities ?? []) {
      this.terrain.scene?.removeEntity(e);
      e.transform.setParent(null);
    }
    this.looks.delete(key);
  }

  /**
   * @private
   * @method same
   * @description Compares two arrays of numbers for exact equality.
   * @param {readonly number[]} a The first array.
   * @param {readonly number[]} b The second array.
   * @returns {boolean} True if both arrays are identical in content and length.
   */
  private static same(a: readonly number[], b: readonly number[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
}