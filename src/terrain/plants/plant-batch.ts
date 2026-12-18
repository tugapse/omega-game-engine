// Draws one look of plants at one level of detail, over the whole terrain: its
// instances are the plants of the cells the view (or the shadows) reach.
import { vec3 } from 'gl-matrix';
import { InstancedMeshRendererBehaviour } from '../../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Mesh } from '../../core/mesh';
import { INSTANCE_FLOATS } from '../../core/render/instancing';
import { Box, Boxes, Containment } from '../../core/spatial';
import { PlantGroup } from './plant-group';

/** What a batch is filled for. */
export type BatchUse = 'view' | 'shadows';

/** Who chooses the plants of the batches. */
export interface BatchOwner {
  prepareView(planes: Float32Array, eye: vec3): void;
  prepareShadows(views: readonly Float32Array[], eye: vec3): void;
}

const local = new Float32Array(24);
let lastSerial = 0;

/** The renderer of one look at one level of detail, for the view or for the shadows. */
export class PlantBatch extends InstancedMeshRendererBehaviour {
  protected override _className = 'PlantBatch';
  /** Never used twice. */
  readonly serial = ++lastSerial;
  private packed = new Float32Array(0);
  private filled = 0;
  private box: Box = Boxes.empty();
  /** Each cell's box and where its plants end. */
  private ends: { box: Box; end: number }[] = [];

  constructor(gl: WebGL2RenderingContext, private readonly owner: BatchOwner, readonly use: BatchUse, group: PlantGroup, level: number) {
    super(gl);
    this._serializationIgnoreKeys.push('owner', 'packed', 'box', 'ends');
    this.mesh = new Mesh();
    const mesh = group.levels[level];
    mesh.sharesBuffers = true;
    this.mesh.meshData = mesh;
    group.dress(this, level);
    // The shadows are never dissolved: they are coarse as they are.
    if (use === 'view' && group.impostor) this.fade = { ...group.impostor, into: level === group.levels.length - 1 };
    this.castShadows = use === 'shadows';
  }

  /** The shadows' batches are never seen. */
  override get shadowOnly(): boolean {
    return this.use === 'shadows';
  }

  override prepareView(planes: Float32Array, eye: vec3): void {
    this.owner.prepareView(planes, eye);
  }

  override prepareShadows(views: readonly Float32Array[], eye: vec3): void {
    this.owner.prepareShadows(views, eye);
  }

  /** A lamp's view gets only the plants up to the last cell in it (nearest cells come first). */
  override instancesWithin(planes: Float32Array): number {
    Boxes.toModelSpace(planes, this.parent.transform.modelMatrix, local);
    for (let i = this.ends.length - 1; i >= 0; i--) if (Boxes.contained(local, this.ends[i].box) !== Containment.Outside) return this.ends[i].end;
    return 0;
  }

  /** Starts over, with room for some plants. */
  begin(total: number): void {
    const floats = total * INSTANCE_FLOATS;
    if (this.packed.length < floats) this.packed = new Float32Array(Math.ceil(floats * 1.25));
    this.filled = 0;
    this.box = Boxes.empty();
    this.ends = [];
  }

  /** Adds the first plants of a cell. */
  add(data: Float32Array, count: number, box: Box): void {
    this.packed.set(count * INSTANCE_FLOATS === data.length ? data : data.subarray(0, count * INSTANCE_FLOATS), this.filled * INSTANCE_FLOATS);
    this.filled += count;
    Boxes.include(this.box, box);
    this.ends.push({ box, end: this.filled });
  }

  /** Draws what was added from now on. */
  end(): void {
    if (!this.filled && !this.instanceTotal) return;
    const b = this.box;
    const center = this.filled ? vec3.fromValues((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2) : vec3.create();
    const radius = this.filled ? Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 : 0;
    this.setInstances(this.packed, this.filled, { center, radius });
  }
}
