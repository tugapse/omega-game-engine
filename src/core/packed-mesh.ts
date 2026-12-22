// A mesh kept as GPU-ready typed arrays: one interleaved Float32Array of
// vertices and the indices, as a baked file holds them (no vec3 per vertex,
// no conversion at upload). Its GPU buffers are shared by every renderer that
// draws it (see mesh-buffers.ts).
import { MeshData } from './mesh';
import type { Sphere } from './render/culling';

/**
 * @interface VertexLayout
 * @description Defines the structure and layout of attributes within an interleaved vertex buffer.
 */
export interface VertexLayout {
  /** Floats per vertex. */
  floats: number;
  /** Offset of the position attribute in the interleaved data (in floats). */
  position: number;
  /** Offset of the normal attribute in the interleaved data (in floats). */
  normal: number;
  /** Offset of the UV attribute in the interleaved data (in floats). */
  uv: number;
  /** Offset of extra vertex data (e.g., tint, wind level, AO), or -1 if none. */
  extra: number;
}

/**
 * @constant PROP_VERTEX_LAYOUT
 * @description The standard vertex format for baked props: position, normal, uv, followed by extra data (tint, wind level, wind phase, AO).
 */
export const PROP_VERTEX_LAYOUT: VertexLayout = { floats: 12, position: 0, normal: 3, uv: 6, extra: 8 };

/**
 * @class PackedMeshData
 * @description Represents a mesh constructed from interleaved, GPU-ready typed arrays (vertices and indices).
 * The arrays are used directly as they are, suitable for immediate upload to a WebGL context,
 * allowing shared buffer usage across multiple renderers.
 * @extends {MeshData}
 */
export class PackedMeshData extends MeshData {
  /** The bounding sphere calculated once for the vertices. */
  readonly localSphere: Sphere;

  /**
   * @constructor
   * @param {Float32Array} packedVertices The interleaved vertices data, structured according to the layout.
   * @param {Uint16Array | Uint32Array} packedIndices The indices defining the triangles.
   * @param {VertexLayout} [layout=PROP_VERTEX_LAYOUT] The layout defining attribute offsets within the vertex data.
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
   * Creates a new PackedMeshData instance from raw interleaved vertex data and indices.
   * @static
   * @param {Float32Array} vertices The interleaved vertices data.
   * @param {Uint16Array | Uint32Array} indices The triangle indices.
   * @param {VertexLayout} [layout=PROP_VERTEX_LAYOUT] The vertex layout to use.
   * @returns {PackedMeshData} The resulting mesh object.
   */
  static fromInterleaved(vertices: Float32Array, indices: Uint16Array | Uint32Array, layout: VertexLayout = PROP_VERTEX_LAYOUT): PackedMeshData {
    return new PackedMeshData(vertices, indices, layout);
  }

  /**
   * Gets the total number of vertices in the mesh.
   * @returns {number} The vertex count.
   */
  get vertexCount(): number {
    return Math.floor(this.packedVertices.length / this.layout.floats);
  }

  /**
   * Overrides MeshData to return the number of indices.
   * @returns {number} The index count.
   */
  override get indexCount(): number {
    return this.packedIndices.length;
  }

  /**
   * Calculates normals. Since the data is pre-packed, this operation is a no-op.
   * @override
   */
  override calculateNormals(): void {}
  /**
   * Calculates tangents and bitangents. Since the data is pre-packed, this operation is a no-op.
   * @override
   */
  override calculateTangentsAndBitangents(): void {}

  /**
   * Calculates the bounding sphere that encloses all vertices.
   * This is done by finding the minimum and maximum extents of the position data.
   * @static
   * @param {Float32Array} vertices The interleaved vertex data.
   * @param {VertexLayout} layout The layout defining attribute offsets.
   * @returns {Sphere} The calculated bounding sphere. Returns a zero-radius sphere if no vertices are present.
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