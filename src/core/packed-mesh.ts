// A mesh kept as GPU-ready typed arrays: one interleaved Float32Array of
// vertices and the indices, as a baked file holds them (no vec3 per vertex,
// no conversion at upload). Its GPU buffers are shared by every renderer that
// draws it (see mesh-buffers.ts).
import { MeshData } from './mesh';
import type { Sphere } from './render/culling';

/** Where each attribute sits in an interleaved vertex, in floats. */
export interface VertexLayout {
  /** Floats per vertex. */
  floats: number;
  position: number;
  normal: number;
  uv: number;
  /** A vec4 of extra values per vertex (props: tint, wind level, wind phase, AO), or -1 for none. */
  extra: number;
}

/** The vertex format of baked props: position, normal, uv, then tint, wind level, wind phase and AO. */
export const PROP_VERTEX_LAYOUT: VertexLayout = { floats: 12, position: 0, normal: 3, uv: 6, extra: 8 };

/**
 * A mesh made from an interleaved Float32Array and its indices. The arrays
 * are used as they are (views into a file's bytes are fine) and uploaded once
 * per WebGL context, whatever the number of renderers drawing the mesh.
 * `vertices`, `normals` and `uvs` stay empty: read `packedVertices`.
 */
export class PackedMeshData extends MeshData {
  /** The sphere around the vertices, worked out once. */
  readonly localSphere: Sphere;

  /**
   * @param packedVertices The interleaved vertices, `layout.floats` per vertex.
   * @param packedIndices The triangles' indices, 0 being the first vertex of `packedVertices`.
   * @param layout Where the attributes sit in a vertex.
   */
  constructor(
    readonly packedVertices: Float32Array,
    readonly packedIndices: Uint16Array | Uint32Array,
    readonly layout: VertexLayout = PROP_VERTEX_LAYOUT,
  ) {
    super([]);
    this.providedNormals = true;
    this.sharesBuffers = true;
    this.localSphere = PackedMeshData.sphereOf(packedVertices, layout);
  }

  /**
   * A mesh from interleaved vertices and indices.
   * @param vertices The interleaved vertices.
   * @param indices The indices.
   * @param layout The vertex layout (the props' by default).
   * @returns The mesh.
   */
  static fromInterleaved(vertices: Float32Array, indices: Uint16Array | Uint32Array, layout: VertexLayout = PROP_VERTEX_LAYOUT): PackedMeshData {
    return new PackedMeshData(vertices, indices, layout);
  }

  /** The number of vertices. */
  get vertexCount(): number {
    return Math.floor(this.packedVertices.length / this.layout.floats);
  }

  override get indexCount(): number {
    return this.packedIndices.length;
  }

  // The typed arrays are the mesh: nothing to work out.
  override calculateNormals(_flat?: boolean): void {}
  override calculateTangentsAndBitangents(): void {}

  /**
   * The sphere around interleaved vertices (centred on their box).
   * @param vertices The interleaved vertices.
   * @param layout Their layout.
   * @returns The sphere; radius 0 at the origin for no vertices.
   */
  static sphereOf(vertices: Float32Array, layout: VertexLayout): Sphere {
    const step = layout.floats, p = layout.position, n = Math.floor(vertices.length / step);
    if (!n) return { center: new Float32Array(3) as unknown as Sphere['center'], radius: 0 };
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const k = i * step + p, x = vertices[k], y = vertices[k + 1], z = vertices[k + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    let r2 = 0;
    for (let i = 0; i < n; i++) {
      const k = i * step + p, dx = vertices[k] - cx, dy = vertices[k + 1] - cy, dz = vertices[k + 2] - cz;
      r2 = Math.max(r2, dx * dx + dy * dy + dz * dz);
    }
    const center = new Float32Array([cx, cy, cz]) as unknown as Sphere['center'];
    return { center, radius: Math.sqrt(r2) };
  }
}

