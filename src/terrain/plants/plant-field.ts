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

/** How a field's plants are drawn. */
export interface PlantFieldOptions {
  castShadows: boolean;
  /** Levels of detail the shadows are coarser than the view. */
  shadowCoarser: number;
  /** No plants beyond this distance (m); they thin out over its last quarter. 0: no limit. */
  drawDistance: number;
}

interface Looks {
  group: PlantGroup;
  entities: SceneEntity[];
  view: PlantBatch[];
  shadows: PlantBatch[];
}

/** A cell's plants of one look, to be copied into a batch. */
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

/** Draws a terrain's plant cells. */
export class PlantField implements BatchOwner {
  readonly options: PlantFieldOptions = { castShadows: true, shadowCoarser: 1, drawDistance: 0 };
  private readonly cells = new Map<string, PlantCell[]>();
  private readonly looks = new Map<string, Looks>();
  private tree: QuadTree<PlantCell> | null = null;
  private readonly last: Record<BatchUse, number[]> = { view: [], shadows: [] };
  private readonly asked: Record<BatchUse, number[]> = { view: [], shadows: [] };

  /**
   * @param gl The context.
   * @param terrain The terrain's entity: the batches are its transient children.
   * @param statsGroup What its draws are counted as.
   */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly terrain: SceneEntity, private readonly statsGroup = 'plants') {}

  /** How many plants the last view drew. */
  get drawn(): number {
    let n = 0;
    for (const l of this.looks.values()) for (const b of l.view) n += b.instanceTotal;
    return n;
  }

  /** The batches, for tests and statistics. */
  get batches(): PlantBatch[] {
    return [...this.looks.values()].flatMap((l) => [...l.view, ...l.shadows]);
  }

  /**
   * Gives a chunk its plants, in place of those it had.
   * @param chunk The chunk's key.
   * @param cells Its cells; none to clear it.
   */
  set(chunk: string, cells: PlantCell[]): void {
    if (cells.length) this.cells.set(chunk, cells);
    else if (!this.cells.delete(chunk)) return;
    for (const c of cells) for (const p of c.parts) this.look(p.group);
    this.tree = null;
  }

  /** Whether a chunk has plants. */
  has(chunk: string): boolean {
    return this.cells.has(chunk);
  }

  /** Plants the quadtree again after changes, and drops the looks no cell has any more. Not while drawing. */
  settle(): void {
    if (this.tree) return;
    this.plant();
    const used = new Set<string>();
    for (const cells of this.cells.values()) for (const c of cells) for (const p of c.parts) used.add(p.group.key);
    for (const key of [...this.looks.keys()]) if (!used.has(key)) this.dropLook(key);
  }

  /** Fills the view's batches with the plants it sees. Called by each batch; the work is done once. */
  prepareView(planes: Float32Array, eye: vec3): void {
    this.prepare('view', [planes], eye);
  }

  /** Fills the shadows' batches with the plants the lights' views reach. */
  prepareShadows(views: readonly Float32Array[], eye: vec3): void {
    this.prepare('shadows', this.options.castShadows ? views : [], eye);
  }

  /** Removes everything drawn. */
  destroy(): void {
    this.cells.clear();
    this.tree = null;
    for (const key of [...this.looks.keys()]) this.dropLook(key);
  }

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

  /** The plants to draw, nearest cells first. */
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

  /** How many of a cell's plants are drawn at a distance, 0 to 1. */
  private share(distance: number): number {
    const far = this.options.drawDistance;
    if (far <= 0) return 1;
    const t = (far - distance) / (far * 0.25);
    return Math.min(Math.max(Math.ceil(t * THIN_STEPS) / THIN_STEPS, 0), 1);
  }

  private toLocal(eye: vec3): vec3 {
    const inverse = mat4.invert(mat4.create(), this.terrain.transform.modelMatrix);
    return inverse ? vec3.transformMat4(vec3.create(), eye, inverse) : vec3.clone(eye);
  }

  private plant(): void {
    this.tree = new QuadTree([...this.cells.values()].flat());
    this.asked.view = [];
    this.asked.shadows = [];
  }

  /** The batches of a look, made when its first plant is. */
  private look(group: PlantGroup): void {
    if (this.looks.has(group.key)) return;
    const l: Looks = { group, entities: [], view: [], shadows: [] };
    group.levels.forEach((_, level) => {
      l.view.push(this.batch(l, 'view', level));
      if (group.shadows) l.shadows.push(this.batch(l, 'shadows', level));
    });
    this.looks.set(group.key, l);
  }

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

  private dropLook(key: string): void {
    for (const e of this.looks.get(key)?.entities ?? []) {
      this.terrain.scene?.removeEntity(e);
      e.transform.setParent(null);
    }
    this.looks.delete(key);
  }

  private static same(a: readonly number[], b: readonly number[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
}
