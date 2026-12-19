// The sheet the water is drawn with: a square of 1 × 1 m, level, made as big as
// the entity's scale says. One mesh per number of divisions, shared by every
// water.
import { vec2, vec3 } from 'gl-matrix';
import { MeshData } from '../core/mesh';

/** Divisions per side there are meshes for. The finest still fits 16-bit indices. */
const DIVISIONS = [16, 32, 64, 128, 254];
/** Vertices each wave needs along its length to look round. */
const PER_WAVE = 6;

const meshes = new Map<number, WaterMesh>();

export class WaterMesh extends MeshData {
  private constructor(readonly divisions: number) {
    super([], [], [], []);
    this.sharesBuffers = true;
    this.providedNormals = true;
    const side = divisions + 1;
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        this.vertices.push(vec3.fromValues(i / divisions - 0.5, 0, j / divisions - 0.5));
        this.normals.push(vec3.fromValues(0, 1, 0));
        this.uvs.push(vec2.fromValues(i / divisions, j / divisions));
      }
    }
    for (let j = 0; j < divisions; j++) {
      for (let i = 0; i < divisions; i++) {
        const a = j * side + i, b = a + side;
        this.indices.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  }

  // The shader needs none.
  override calculateTangentsAndBitangents(): void {}

  /** The mesh with a number of divisions. */
  static of(divisions: number): WaterMesh {
    let mesh = meshes.get(divisions);
    if (!mesh) meshes.set(divisions, (mesh = new WaterMesh(divisions)));
    return mesh;
  }

  /**
   * How many divisions a sheet needs to show its waves.
   * @param size Its longest side (m).
   * @param shortest Its shortest wave (m).
   */
  static divisionsFor(size: number, shortest: number): number {
    const needed = (size / Math.max(shortest, 0.01)) * PER_WAVE;
    return DIVISIONS.find((d) => d >= needed) ?? DIVISIONS[DIVISIONS.length - 1];
  }
}
