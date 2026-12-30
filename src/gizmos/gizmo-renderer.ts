import { mat4 } from 'gl-matrix';
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { EMBEDDED_SHADERS } from '../shaders/embedded-shaders';
import { ShaderSources } from '../shaders/shader-sources';
import { GizmoBuffer, GizmoRows } from './gizmo-buffer';

/** From where gizmos are seen. */
export interface GizmoView {
  /** From the world to the clip space. */
  viewProjection: mat4;
  /** The size drawn to, in pixels. */
  width: number;
  height: number;
  /** How wide lines are, in pixels. */
  lineWidth: number;
}

/** How much is seen of what is behind something. */
const HIDDEN_OPACITY = 0.2;

/** Rows of numbers on the graphics card, and the program that draws them. */
class GizmoLayer {
  private readonly program: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private readonly locations = new Map<string, WebGLUniformLocation | null>();
  private capacity = 0;

  /**
   * @param sizes How many numbers each attribute takes, in order.
   * @param solid Triangles; else lines, one instance each.
   */
  constructor(private readonly gl: WebGL2RenderingContext, sizes: readonly number[], private readonly solid: boolean) {
    const source = (uri: string) => (solid ? EMBEDDED_SHADERS[uri].replace(/^(#version[^\n]*\n)/, '$1#define SOLID\n') : EMBEDDED_SHADERS[uri]);
    this.program = FullscreenProgram.link(gl, source(ShaderSources.vertex.gizmo), source(ShaderSources.frag.gizmo));
    this.vao = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const stride = sizes.reduce((sum, size) => sum + size, 0) * 4;
    let offset = 0;
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset);
      if (!solid) gl.vertexAttribDivisor(i, 1);
      offset += size * 4;
    });
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  /** Sends the rows and gets ready to draw them. */
  begin(rows: GizmoRows, view: GizmoView): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (this.capacity < rows.data.byteLength) {
      this.capacity = rows.data.byteLength;
      gl.bufferData(gl.ARRAY_BUFFER, this.capacity, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, rows.data, 0, rows.count * rows.floats);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uniform('u_viewProjection'), false, view.viewProjection as Float32Array);
    if (!this.solid) {
      gl.uniform2f(this.uniform('u_viewport'), view.width, view.height);
      gl.uniform1f(this.uniform('u_width'), view.lineWidth);
    }
    gl.bindVertexArray(this.vao);
  }

  draw(rows: GizmoRows, opacity: number): void {
    const gl = this.gl;
    gl.uniform1f(this.uniform('u_opacity'), opacity);
    if (this.solid) gl.drawArrays(gl.TRIANGLES, 0, rows.count);
    else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rows.count);
  }

  dispose(): void {
    this.gl.deleteProgram(this.program);
    this.gl.deleteVertexArray(this.vao);
    this.gl.deleteBuffer(this.buffer);
  }

  private uniform(name: string): WebGLUniformLocation | null {
    if (!this.locations.has(name)) this.locations.set(name, this.gl.getUniformLocation(this.program, name));
    return this.locations.get(name)!;
  }
}

/**
 * Draws a `GizmoBuffer` over a scene that is already drawn, with its depth
 * still there: what is behind something is faint. No depth is written.
 */
export class GizmoRenderer {
  private lines: GizmoLayer | null = null;
  private solids: GizmoLayer | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  draw(buffer: GizmoBuffer, view: GizmoView): void {
    if (!buffer.lines.count && !buffer.vertices.count) return;
    const gl = this.gl;
    const culled = gl.isEnabled(gl.CULL_FACE), blended = gl.isEnabled(gl.BLEND), tested = gl.isEnabled(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    // The canvas's own alpha stays as it was: the page must not show through.
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);

    if (buffer.vertices.count) this.layer((this.solids ??= new GizmoLayer(gl, [3, 4], true)), buffer.vertices, view);
    if (buffer.lines.count) this.layer((this.lines ??= new GizmoLayer(gl, [3, 3, 4], false)), buffer.lines, view);

    gl.bindVertexArray(null);
    gl.useProgram(null);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (culled) gl.enable(gl.CULL_FACE);
    if (!blended) gl.disable(gl.BLEND);
    if (!tested) gl.disable(gl.DEPTH_TEST);
  }

  dispose(): void {
    this.lines?.dispose();
    this.solids?.dispose();
    this.lines = this.solids = null;
  }

  private layer(layer: GizmoLayer, rows: GizmoRows, view: GizmoView): void {
    const gl = this.gl;
    layer.begin(rows, view);
    gl.depthFunc(gl.GREATER);
    layer.draw(rows, HIDDEN_OPACITY);
    gl.depthFunc(gl.LEQUAL);
    layer.draw(rows, 1);
  }
}
