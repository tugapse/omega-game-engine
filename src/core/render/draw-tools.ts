// Points, lines and pictures drawn off screen: what editors draw over a scene
// with a renderer's shader, apart from the renderers of a game.
import type { RendererBehaviour } from '../../behaviours/renderer/renderer-behaviour';
import { ShaderUniformsEnum } from '../../enums/shader-uniforms.enum';
import { ProgramState } from './program-state';

/** A point in space (a `vec3`, or a `Vector3`'s `vector`). */
type Point = ArrayLike<number>;

/**
 * Draws points and lines one at a time. Each is a draw of its own: for a few
 * marks, not for a game's meshes (a `MeshData` with `GLPrimitiveType.LINES` is).
 */
export class DrawTools {
  private buffer: WebGLBuffer | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * A point, with a renderer's shader and settings.
   * @param size In pixels (the shader's `u_pointSize`).
   */
  point(renderer: RendererBehaviour, at: Point, size = 10): void {
    this.draw(renderer, this.gl.POINTS, [at[0], at[1], at[2]], size);
  }

  /** A line, with a renderer's shader and settings. */
  line(renderer: RendererBehaviour, from: Point, to: Point): void {
    this.draw(renderer, this.gl.LINES, [from[0], from[1], from[2], to[0], to[1], to[2]]);
  }

  /** Frees its buffer; it may be used again. */
  destroy(): void {
    if (this.buffer) this.gl.deleteBuffer(this.buffer);
    this.buffer = null;
  }

  private draw(renderer: RendererBehaviour, mode: number, places: number[], pointSize?: number): void {
    const gl = this.gl, shader = renderer.beginDraw();
    if (!shader) return;
    if (pointSize !== undefined) shader.setFloat('u_pointSize', pointSize);
    gl.bindVertexArray(null);
    this.buffer ??= gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(places), gl.DYNAMIC_DRAW);
    const position = ProgramState.of(gl, shader.shaderProgram!).attribute(ShaderUniformsEnum.A_POSITION);
    if (position >= 0) {
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(mode, 0, places.length / 3);
      gl.disableVertexAttribArray(position);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    shader.release();
  }
}
