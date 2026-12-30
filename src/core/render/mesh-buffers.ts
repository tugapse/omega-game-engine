// GPU buffers shared between renderers: a mesh marked `sharesBuffers` (and
// every packed mesh) is uploaded once per WebGL context, and each renderer that
// draws it points at the same buffers instead of uploading its own copy.
import type { MeshData } from '../mesh';
import { MeshUpload } from './mesh-upload';

/** Byte offsets of an interleaved vertex: every attribute reads the position buffer with this stride. */
export interface InterleavedLayout {
  stride: number;
  position: number;
  normal: number;
  uv: number;
  /** -1 when the vertices have no extra vec4. */
  extra: number;
}

/** The GPU buffers of one mesh, as a program reads them. */
export interface MeshBuffers {
  position: WebGLBuffer | null;
  normal: WebGLBuffer | null;
  uv: WebGLBuffer | null;
  tangent: WebGLBuffer | null;
  bitangent: WebGLBuffer | null;
  indices: WebGLBuffer | null;
  /** Meshes with vertex colours, or a second uv. */
  color?: WebGLBuffer | null;
  uv2?: WebGLBuffer | null;
  /** Skinned meshes: 4 joint indices per vertex (UNSIGNED_SHORT). */
  joints?: WebGLBuffer | null;
  /** Skinned meshes: 4 joint weights per vertex. */
  weights?: WebGLBuffer | null;
  /** Set for interleaved vertices (position, normal and uv are then the same buffer). */
  interleaved?: InterleavedLayout;
  /** UNSIGNED_SHORT or UNSIGNED_INT. */
  indexType: number;
}

const shared = new WeakMap<WebGL2RenderingContext, WeakMap<MeshData, MeshBuffers>>();

/** How many uploads the shared cache has done (for measuring). */
export const sharedBufferStats = { uploads: 0 };

/** The GPU buffers of meshes, shared by everyone who draws the same mesh. */
export class SharedMeshes {
  /**
   * The shared buffers of a mesh on a context, uploaded the first time. They are filled as triangles, as any renderer may draw them.
   * @param gl The context.
   * @param mesh The mesh (the key: the same object gets the same buffers).
   */
  static of(gl: WebGL2RenderingContext, mesh: MeshData): MeshBuffers {
    let byMesh = shared.get(gl);
    if (!byMesh) shared.set(gl, (byMesh = new WeakMap()));
    let buffers = byMesh.get(mesh);
    if (!buffers) {
      buffers = MeshUpload.upload(gl, mesh);
      byMesh.set(mesh, buffers);
      sharedBufferStats.uploads++;
    }
    return buffers;
  }

  /**
   * Whether a mesh already has shared buffers on a context.
   * @param gl The context.
   * @param mesh The mesh.
   */
  static has(gl: WebGL2RenderingContext, mesh: MeshData): boolean {
    return !!shared.get(gl)?.has(mesh);
  }

  /**
   * Deletes a mesh's shared buffers on a context (when nothing draws it any more).
   * @param gl The context.
   * @param mesh The mesh.
   */
  static release(gl: WebGL2RenderingContext, mesh: MeshData): void {
    const buffers = shared.get(gl)?.get(mesh);
    if (!buffers) return;
    shared.get(gl)!.delete(mesh);
    for (const b of MeshUpload.list(buffers)) gl.deleteBuffer(b);
  }
}
