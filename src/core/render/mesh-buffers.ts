// GPU buffers shared between renderers: a mesh marked `sharesBuffers` (and
// every packed mesh) is uploaded once per WebGL context, and each shader that
// draws it points at the same buffers instead of uploading its own copy.
import type { MeshData } from '../mesh';
import type { PackedMeshData } from '../packed-mesh';

/** Byte offsets of an interleaved vertex: every attribute reads the position buffer with this stride. */
export interface InterleavedLayout {
  /** The total size of one vertex in bytes. */
  stride: number;
  /** Byte offset for the position attribute. */
  position: number;
  /** Byte offset for the normal attribute. */
  normal: number;
  /** Byte offset for the UV attribute. */
  uv: number;
  /** Byte offset for any extra vec4 data. -1 when the vertices have no extra vec4. */
  extra: number;
}

/** The GPU buffers of one mesh, as a shader binds them. */
export interface SharedMeshBuffers {
  /** The WebGLBuffer for vertex positions. */
  position: WebGLBuffer | null;
  /** The WebGLBuffer for vertex normals. */
  normal: WebGLBuffer | null;
  /** The WebGLBuffer for texture coordinates (UVs). */
  uv: WebGLBuffer | null;
  /** The WebGLBuffer for vertex tangents. */
  tangent: WebGLBuffer | null;
  /** The WebGLBuffer for vertex bitangents. */
  bitangent: WebGLBuffer | null;
  /** The WebGLBuffer containing the indices for drawing. */
  indices: WebGLBuffer | null;
  /** Set for interleaved vertices (position, normal and uv are then the same buffer). */
  interleaved?: InterleavedLayout;
  /** The type of index used (e.g., UNSIGNED_SHORT or UNSIGNED_INT). */
  indexType: number;
}

/** WeakMap storing shared buffers keyed by WebGL context and MeshData object. */
const shared = new WeakMap<WebGL2RenderingContext, WeakMap<MeshData, SharedMeshBuffers>>();

/** How many uploads the shared cache has done (for measuring). */
export const sharedBufferStats = { uploads: 0 };

/** The GPU buffers of meshes, shared by everyone who draws the same mesh. */
export class SharedMeshes {
  /**
   * The shared buffers of a mesh on a context, made by `create` the first time.
   * @param gl The WebGL2RenderingContext.
   * @param mesh The mesh object (the key: the same object gets the same buffers).
   * @param create A function that generates the SharedMeshBuffers for the mesh.
   * @returns The shared buffers for the mesh.
   */
  static buffers(gl: WebGL2RenderingContext, mesh: MeshData, create: () => SharedMeshBuffers): SharedMeshBuffers {
    let byMesh = shared.get(gl);
    if (!byMesh) shared.set(gl, (byMesh = new WeakMap()));
    let buffers = byMesh.get(mesh);
    if (!buffers) {
      buffers = create();
      byMesh.set(mesh, buffers);
      sharedBufferStats.uploads++;
    }
    return buffers;
  }

  /**
   * Whether a mesh already has shared buffers on a context.
   * @param gl The WebGL2RenderingContext.
   * @param mesh The mesh object.
   * @returns True if shared buffers exist for the mesh on the context, false otherwise.
   */
  static has(gl: WebGL2RenderingContext, mesh: MeshData): boolean {
    return !!shared.get(gl)?.has(mesh);
  }

  /**
   * Deletes a mesh's shared buffers on a context (when nothing draws it any more).
   * @param gl The WebGL2RenderingContext.
   * @param mesh The mesh object.
   */
  static release(gl: WebGL2RenderingContext, mesh: MeshData): void {
    const buffers = shared.get(gl)?.get(mesh);
    if (!buffers) return;
    shared.get(gl)!.delete(mesh);
    const all = new Set([buffers.position, buffers.normal, buffers.uv, buffers.tangent, buffers.bitangent, buffers.indices]);
    for (const b of all) if (b) gl.deleteBuffer(b);
  }

  /**
   * Uploads a packed mesh: one vertex buffer and one index buffer, straight from its typed arrays.
   * @param gl The WebGL2RenderingContext.
   * @param mesh The packed mesh object.
   * @returns The resulting SharedMeshBuffers for the packed mesh.
   */
  static uploadPacked(gl: WebGL2RenderingContext, mesh: PackedMeshData): SharedMeshBuffers {
    const vertices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.packedVertices, gl.STATIC_DRAW);
    const indices = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.packedIndices, gl.STATIC_DRAW);
    const l = mesh.layout;
    return {
      position: vertices, normal: vertices, uv: vertices, tangent: null, bitangent: null, indices,
      interleaved: { stride: l.floats * 4, position: l.position * 4, normal: l.normal * 4, uv: l.uv * 4, extra: l.extra >= 0 ? l.extra * 4 : -1 },
      indexType: mesh.packedIndices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
    };
  }
}