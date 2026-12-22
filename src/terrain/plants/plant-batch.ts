// Draws one look of plants at one level of detail, over the whole terrain: its
// instances are the plants of the cells the view (or the shadows) reach.
import { vec3 } from 'gl-matrix';
import { InstancedMeshRendererBehaviour } from '../../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Mesh } from '../../core/mesh';
import { INSTANCE_FLOATS } from '../../core/render/instancing';
import { Box, Boxes, Containment } from '../../core/spatial';
import { PlantGroup } from './plant-group';

/**
 * @typedef {'view' | 'shadows'} BatchUse
 * Defines the purpose for which a batch is being filled (rendering for view or shadows).
 */
/**
 * @interface BatchOwner
 * Defines the contract for an object responsible for determining which plants belong to a batch
 * based on the current rendering context (view planes or shadow views).
 */
export interface BatchOwner {
  /**
   * Prepares the batch for view rendering by calculating which plants are visible based on view planes.
   * @param {Float32Array} planes - The view frustum planes.
   * @param {vec3} eye - The camera's eye position.
   * @returns {void}
   */
  prepareView(planes: Float32Array, eye: vec3): void;
  /**
   * Prepares the batch for shadow rendering by calculating which plants are visible based on shadow views.
   * @param {readonly Float32Array[]} views - An array of shadow view matrices/planes.
   * @param {vec3} eye - The camera's eye position.
   * @returns {void}
   */
  prepareShadows(views: readonly Float32Array[], eye: vec3): void;
}

const local = new Float32Array(24);
let lastSerial = 0;

/**
 * The renderer of one look at one level of detail, for the view or for the shadows.
 * Extends InstancedMeshRendererBehaviour to handle batched rendering of plant instances.
 * @extends InstancedMeshRendererBehaviour
 */
export class PlantBatch extends InstancedMeshRendererBehaviour {
  /**
   * @private
   * @type {string}
   */
  protected override _className = 'PlantBatch';
  /** Never used twice. */
  readonly serial = ++lastSerial;
  /** @private @type {Float32Array} */
  private packed = new Float32Array(0);
  /** @private @type {number} */
  private filled = 0;
  /** @private @type {Box} */
  private box: Box = Boxes.empty();
  /** @private @type {{ box: Box; end: number }[]} */
  private ends: { box: Box; end: number }[] = [];

  /**
   * Creates an instance of PlantBatch.
   * @param {WebGL2RenderingContext} gl - The WebGL 2 rendering context.
   * @param {BatchOwner} owner - The owner responsible for determining plant visibility.
   * @param {BatchUse} use - Specifies whether this batch is for 'view' or 'shadows'.
   * @param {PlantGroup} group - The group containing the plant data and levels.
   * @param {number} level - The level of detail (LOD) for this batch.
   */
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

  /**
   * @override
   * @returns {boolean} True if this batch is exclusively for shadows.
   */
  override get shadowOnly(): boolean {
    return this.use === 'shadows';
  }

  /**
   * @override
   * @param {Float32Array} planes - The view frustum planes.
   * @param {vec3} eye - The camera's eye position.
   * @returns {void}
   */
  override prepareView(planes: Float32Array, eye: vec3): void {
    this.owner.prepareView(planes, eye);
  }

  /**
   * @override
   * @param {readonly Float32Array[]} views - An array of shadow view matrices/planes.
   * @param {vec3} eye - The camera's eye position.
   * @returns {void}
   */
  override prepareShadows(views: readonly Float32Array[], eye: vec3): void {
    this.owner.prepareShadows(views, eye);
  }

  /**
   * Determines the number of instances within the view frustum based on the provided planes.
   * Iterates backwards through stored cell ends to find the last cell fully contained within the view.
   * @param {Float32Array} planes - The view frustum planes.
   * @returns {number} The count of instances to draw.
   */
  override instancesWithin(planes: Float32Array): number {
    Boxes.toModelSpace(planes, this.parent.transform.modelMatrix, local);
    for (let i = this.ends.length - 1; i >= 0; i--) if (Boxes.contained(local, this.ends[i].box) !== Containment.Outside) return this.ends[i].end;
    return 0;
  }

  /**
   * Resets the batch state, preparing it to receive new plant data.
   * @param {number} total - The maximum expected number of instances.
   * @returns {void}
   */
  begin(total: number): void {
    const floats = total * INSTANCE_FLOATS;
    if (this.packed.length < floats) this.packed = new Float32Array(Math.ceil(floats * 1.25));
    this.filled = 0;
    this.box = Boxes.empty();
    this.ends = [];
  }

  /**
   * Adds the plant data from a cell to the batch.
   * @param {Float32Array} data - The instance data for the plants in the cell.
   * @param {number} count - The number of plants in the cell.
   * @param {Box} box - The bounding box of the plants in the cell.
   * @returns {void}
   */
  add(data: Float32Array, count: number, box: Box): void {
    this.packed.set(count * INSTANCE_FLOATS === data.length ? data : data.subarray(0, count * INSTANCE_FLOATS), this.filled * INSTANCE_FLOATS);
    this.filled += count;
    Boxes.include(this.box, box);
    this.ends.push({ box, end: this.filled });
  }

  /**
   * Finalizes the batch, setting the instance data and bounding sphere information for rendering.
   * @returns {void}
   */
  end(): void {
    if (!this.filled && !this.instanceTotal) return;
    const b = this.box;
    const center = this.filled ? vec3.fromValues((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2) : vec3.create();
    const radius = this.filled ? Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 : 0;
    this.setInstances(this.packed, this.filled, { center, radius });
  }
}