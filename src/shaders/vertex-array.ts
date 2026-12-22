/**
 * @fileoverview Implements the VertexArray class for managing and binding WebGL vertex attribute configurations.
 * This class caches the state of bound buffers and programs to avoid redundant setup calls during rendering.
 */
// The vertex array of one shader: which buffers its program's attributes read,
// recorded once and bound with a single call per draw. It is recorded again
// when the buffers, the program or the instances change (another level of
// detail, a mesh uploaded again).
import type { WebGLBuffers } from './shader';

/** A vertex array kept while what it records stays the same. */
export class VertexArray {
  private vao: WebGLVertexArrayObject | null = null;
  private recorded: unknown[] = [];

  /**
   * Creates an instance of VertexArray.
   * @param gl The WebGL2RenderingContext used for all operations.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Binds the array, recording it first when something it depends on changed.
   * @param program The program whose attributes it feeds.
   * @param buffers The mesh's buffers.
   * @param instances The instances' buffer, or null.
   * @param record Points the attributes at the buffers (the array is bound meanwhile).
   */
  bind(program: WebGLProgram, buffers: WebGLBuffers, instances: WebGLBuffer | null, record: () => void): void {
    const b = buffers;
    const now = [program, b.position, b.normal, b.uv, b.tangent, b.bitangent, b.indices, b.joints ?? null, b.weights ?? null, b.interleaved ?? null, instances];
    if (this.vao && now.every((v, i) => v === this.recorded[i])) {
      this.gl.bindVertexArray(this.vao);
      return;
    }
    // A new one: an attribute the last recording enabled must not linger.
    this.destroy();
    this.vao = this.gl.createVertexArray();
    this.gl.bindVertexArray(this.vao);
    record();
    this.recorded = now;
  }

  /** Back to the context's own array, which code outside the renderers uses. */
  unbind(): void {
    this.gl.bindVertexArray(null);
  }

  /** Frees the array; binding it again records a new one. */
  destroy(): void {
    if (this.vao) this.gl.deleteVertexArray(this.vao);
    this.vao = null;
    this.recorded = [];
  }
}