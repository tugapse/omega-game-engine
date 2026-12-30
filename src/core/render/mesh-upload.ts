import { vec3 } from 'gl-matrix';
import type { MeshData } from '../mesh';
import { SkinnedMeshData } from '../model/model-data';
import { PackedMeshData } from '../packed-mesh';
import { GLPrimitiveType } from '../../enums/gl-primitive-type.enum';
import type { MeshBuffers } from './mesh-buffers';
import { Primitives } from './primitives';

const UNSIGNED_SHORT = 0x1403;

/** Sends meshes to the GPU. */
export class MeshUpload {
  /** The buffers of nothing. */
  static none(): MeshBuffers {
    return { position: null, normal: null, uv: null, tangent: null, bitangent: null, indices: null, indexType: UNSIGNED_SHORT };
  }

  /** Every buffer there is, once each. */
  static list(b: MeshBuffers): WebGLBuffer[] {
    const all = [b.position, b.normal, b.uv, b.tangent, b.bitangent, b.indices, b.joints, b.weights, b.color, b.uv2];
    return [...new Set(all)].filter((buffer): buffer is WebGLBuffer => !!buffer);
  }

  /**
   * Makes the buffers of a mesh.
   * @param gl The context.
   * @param mesh The mesh: its normals and tangents are worked out first when missing.
   * @param primitive What its indices make: only triangles have normals and tangents to work out.
   */
  static upload(gl: WebGL2RenderingContext, mesh: MeshData, primitive = GLPrimitiveType.TRIANGLES): MeshBuffers {
    if (mesh instanceof PackedMeshData) return MeshUpload.packed(gl, mesh);
    // Nothing in it yet, as in a tile map without tiles.
    if (mesh.vertices.length) MeshUpload.complete(mesh, primitive);
    const count = mesh.vertices.length;
    const vertices = (list: readonly ArrayLike<number>[] | undefined, size: number) => MeshUpload.buffer(gl, gl.ARRAY_BUFFER, MeshUpload.flat(list ?? [], size));
    const buffers: MeshBuffers = {
      ...MeshUpload.none(),
      position: vertices(mesh.vertices, 3),
      normal: vertices(mesh.normals, 3),
      uv: vertices(mesh.uvs, 2),
      tangent: mesh.tangents?.length ? vertices(mesh.tangents, 3) : null,
      bitangent: mesh.bitangents?.length ? vertices(mesh.bitangents, 3) : null,
    };
    if (mesh instanceof SkinnedMeshData && mesh.joints.length) {
      buffers.joints = MeshUpload.buffer(gl, gl.ARRAY_BUFFER, mesh.joints);
      buffers.weights = MeshUpload.buffer(gl, gl.ARRAY_BUFFER, mesh.weights);
    }
    if (count && mesh.colors?.length === count) buffers.color = vertices(mesh.colors, 4);
    if (count && mesh.uvs2?.length === count) buffers.uv2 = vertices(mesh.uvs2, 2);
    // 16-bit indices address 65 536 vertices; bigger meshes need 32-bit ones.
    const wide = count > 0xffff;
    buffers.indices = MeshUpload.buffer(gl, gl.ELEMENT_ARRAY_BUFFER, wide ? new Uint32Array(mesh.indices) : new Uint16Array(mesh.indices));
    buffers.indexType = wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    return buffers;
  }

  /** Vectors as the GPU takes them, one after the other. */
  static flat(vectors: readonly ArrayLike<number>[], size: number): Float32Array<ArrayBuffer> {
    const data = new Float32Array(vectors.length * size);
    for (let i = 0; i < vectors.length; i++) for (let k = 0; k < size; k++) data[i * size + k] = vectors[i][k];
    return data;
  }

  private static complete(mesh: MeshData, primitive: GLPrimitiveType): void {
    const surface = Primitives.areTriangles(primitive);
    if (surface && (!mesh.providedNormals || mesh.normals.length !== mesh.vertices.length)) mesh.calculateNormals();
    // Points and lines face nowhere: without normals of their own they are lit as the ground is.
    else if (mesh.normals.length !== mesh.vertices.length) mesh.normals = mesh.vertices.map(() => vec3.fromValues(0, 1, 0));
    if (surface) mesh.calculateTangentsAndBitangents();
  }

  /** Vertices one after the other in one buffer. */
  private static packed(gl: WebGL2RenderingContext, mesh: PackedMeshData): MeshBuffers {
    const vertices = MeshUpload.buffer(gl, gl.ARRAY_BUFFER, mesh.packedVertices);
    const indices = MeshUpload.buffer(gl, gl.ELEMENT_ARRAY_BUFFER, mesh.packedIndices);
    const l = mesh.layout;
    return {
      position: vertices, normal: vertices, uv: vertices, tangent: null, bitangent: null, indices,
      interleaved: { stride: l.floats * 4, position: l.position * 4, normal: l.normal * 4, uv: l.uv * 4, extra: l.extra >= 0 ? l.extra * 4 : -1 },
      indexType: mesh.packedIndices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
    };
  }

  private static buffer(gl: WebGL2RenderingContext, target: number, data: AllowSharedBufferSource): WebGLBuffer | null {
    const buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return buffer;
  }
}
