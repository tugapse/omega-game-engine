import type { MeshData } from '../mesh';
import { GLPrimitiveType } from '../../enums/gl-primitive-type.enum';
import { InstanceBatch, InstanceLayout, InstanceSource, Instancing } from './instancing';
import { MeshBuffers, SharedMeshes } from './mesh-buffers';
import { MeshUpload } from './mesh-upload';
import { VertexArray } from './vertex-array';
import { VertexAttributes } from './vertex-attributes';

/** Programs a mesh keeps a vertex array for: its shader's, its shadow's, and those of the last ones it had. */
const MAX_ARRAYS = 4;

/**
 * A mesh on the GPU: its buffers and how each program that draws it reads them.
 * Every renderer has its own, so several can draw different meshes with one shader.
 */
export class GpuMesh {
  private _buffers: MeshBuffers = MeshUpload.none();
  /** The buffers belong to the mesh data, not to this: other renderers draw them too. */
  private shared = false;
  private _ready = false;
  private readonly arrays = new Map<WebGLProgram, VertexArray>();
  private bound: VertexArray | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** The buffers to draw. Their contents may be written over in place. */
  get buffers(): Readonly<MeshBuffers> {
    return this._buffers;
  }

  /** Type of the index buffer: UNSIGNED_INT for meshes over 65 535 vertices. */
  get indexType(): number {
    return this._buffers.indexType;
  }

  /** Whether it has a mesh to draw. */
  get ready(): boolean {
    return this._ready;
  }

  /**
   * Sends a mesh to the GPU, in place of the one before.
   * @param mesh The mesh. One that `sharesBuffers` is sent once for everything that draws it.
   * @param primitive What its indices make: only triangles have normals and tangents to work out.
   */
  fill(mesh: MeshData, primitive = GLPrimitiveType.TRIANGLES): void {
    this.use(mesh.sharesBuffers ? SharedMeshes.of(this.gl, mesh) : MeshUpload.upload(this.gl, mesh, primitive), mesh.sharesBuffers);
  }

  /**
   * Draws some buffers from now on, freeing those before.
   * @param buffers The buffers. They are this mesh's own, and go with it, unless `shared`.
   */
  use(buffers: MeshBuffers, shared = false): void {
    this.free(buffers);
    this._buffers = buffers;
    this.shared = shared;
    this._ready = true;
  }

  /**
   * Binds what a program reads: the attributes and the indices, and the instances if there are any.
   * Recorded once for each program. Call `unbind` after drawing.
   */
  bind(program: WebGLProgram, instances: Pick<InstanceSource, 'buffer' | 'layout'> | null = null): void {
    const array = this.arrayOf(program);
    this.bound = array;
    array.bind(this._buffers, instances?.buffer ?? null, () => {
      VertexAttributes.bind(this.gl, program, this._buffers);
      if (instances) Instancing.bind(this.gl, program, instances.buffer, instances.layout);
    });
  }

  /** Leaves what `bind` bound. */
  unbind(): void {
    this.bound?.unbind();
    this.bound = null;
  }

  /** Draws a batch of instances with a program in use and its uniforms set. */
  static drawBatch(gl: WebGL2RenderingContext, program: WebGLProgram, batch: InstanceBatch, layout: InstanceLayout | undefined, mode: number): void {
    batch.mesh.bind(program, { buffer: batch.buffer, layout });
    gl.drawElementsInstanced(mode, batch.indexCount, batch.mesh.indexType, 0, batch.count);
    batch.mesh.unbind();
  }

  /** Frees what is its own. It can be filled again. */
  destroy(): void {
    this.free(null);
    for (const array of this.arrays.values()) array.destroy();
    this.arrays.clear();
    this.bound = null;
    this._buffers = MeshUpload.none();
    this.shared = false;
    this._ready = false;
  }

  /** Deletes its own buffers, but for those the next ones keep. */
  private free(next: MeshBuffers | null): void {
    if (this.shared || this._buffers === next) return;
    const kept = new Set(next ? MeshUpload.list(next) : []);
    for (const buffer of MeshUpload.list(this._buffers)) if (!kept.has(buffer)) this.gl.deleteBuffer(buffer);
  }

  private arrayOf(program: WebGLProgram): VertexArray {
    let array = this.arrays.get(program);
    if (array) return array;
    // Programs compiled again leave theirs behind: the oldest goes.
    if (this.arrays.size >= MAX_ARRAYS) {
      const [oldest, old] = this.arrays.entries().next().value!;
      old.destroy();
      this.arrays.delete(oldest);
    }
    this.arrays.set(program, (array = new VertexArray(this.gl)));
    return array;
  }
}
