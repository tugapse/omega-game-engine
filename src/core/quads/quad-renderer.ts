// Draws a QuadBatch: its buffer, its vertex array and the shader.
import { mat4 } from 'gl-matrix';
import { GlyphAtlas } from '../../text/glyph-atlas';
import { EMBEDDED_SHADERS } from '../../shaders/embedded-shaders';
import { withIncludes } from '../../shaders/shader-includes';
import { FOG_SKY_UNITS, FogSkies } from '../../sky/fog-sky';
import { ShaderSources } from '../../shaders/shader-sources';
import { FullscreenProgram } from '../render/fullscreen-program';
import { FallbackTextures } from '../render/fallback-textures';
import { SceneFog } from '../scene-fog';
import { QUAD_FLOATS, QuadBatch } from './quad-batch';

const ATTRIBUTES = QUAD_FLOATS / 4;
const BYTES = QUAD_FLOATS * 4;

/**
 * Quads that are in the scene, and not over it: their colours are linear and they have fog.
 * @interface
 */
export interface QuadWorld {
  model: mat4;
  eye: ArrayLike<number>;
  fog: SceneFog | null;
}

/**
 * @interface
 * @description Represents a compiled shader program along with a helper to retrieve uniform locations.
 */
interface QuadProgram { program: WebGLProgram; uniform(name: string): WebGLUniformLocation | null }

/**
 * The GPU's side of a batch.
 * @class
 */
export class QuadRenderer {
  private static readonly programs = new WeakMap<WebGL2RenderingContext, Map<string, QuadProgram>>();

  private buffer: WebGLBuffer | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private sent = -1;
  private capacity = 0;

  /**
   * @param gl The WebGL2RenderingContext to use for rendering operations.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Draws a batch. Depth, blending and culling are left as it needs them:
   * depth is tested only in the world, and never written.
   * @param batch What to draw.
   * @param matrix From the batch's space to the clip space.
   * @param world Set when it is in the scene.
   * @returns The number of draws.
   */
  draw(batch: QuadBatch, matrix: mat4, world: QuadWorld | null = null): number {
    if (!batch.count) return 0;
    const gl = this.gl, program = QuadRenderer.program(gl, !!world);
    this.upload(batch);
    gl.useProgram(program.program);
    gl.uniformMatrix4fv(program.uniform('u_matrix'), false, matrix as Float32Array);
    gl.uniform1i(program.uniform('u_atlas'), 0);
    gl.uniform1i(program.uniform('u_image'), 1);
    if (world) QuadRenderer.setWorld(gl, program, world);
    gl.disable(gl.CULL_FACE);
    if (world) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
    } else gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    // The canvas's own alpha stays as it was: the page must not show through.
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, GlyphAtlas.shared.texture(gl));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (const run of batch.runs) {
      gl.bindTexture(gl.TEXTURE_2D, run.texture ?? FallbackTextures.get(gl, 'white'));
      // WebGL has no "first instance": the attributes start further on instead.
      for (let i = 0; i < ATTRIBUTES; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, BYTES, run.first * BYTES + i * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, run.count);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    gl.depthMask(true);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    return batch.runs.length;
  }

  /**
   * Releases all GPU resources associated with this renderer.
   */
  dispose(): void {
    this.gl.deleteBuffer(this.buffer);
    this.gl.deleteVertexArray(this.vao);
    this.buffer = this.vao = null;
    this.sent = -1;
    this.capacity = 0;
  }

  /**
   * Uploads the batch data to the GPU buffer if the version has changed or if the buffer needs initialization.
   * @param batch The batch data to upload.
   */
  private upload(batch: QuadBatch): void {
    const gl = this.gl;
    if (!this.vao) {
      this.vao = gl.createVertexArray();
      this.buffer = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      for (let i = 0; i < ATTRIBUTES; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
    }
    if (this.sent === batch.version) return;
    this.sent = batch.version;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (this.capacity < batch.data.byteLength) {
      this.capacity = batch.data.byteLength;
      gl.bufferData(gl.ARRAY_BUFFER, this.capacity, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data, 0, batch.count * QUAD_FLOATS);
  }

  /**
   * Sets world-space uniforms for the rendering program if the quad is in the world.
   * @param gl The WebGL2RenderingContext.
   * @param program The QuadProgram instance.
   * @param world The QuadWorld containing scene data.
   */
  private static setWorld(gl: WebGL2RenderingContext, program: QuadProgram, world: QuadWorld): void {
    const { fog } = world, on = !!fog?.enabled;
    gl.uniformMatrix4fv(program.uniform('u_model'), false, world.model as Float32Array);
    gl.uniform3f(program.uniform('u_eye'), world.eye[0], world.eye[1], world.eye[2]);
    gl.uniform1i(program.uniform('u_fog'), on ? 1 : 0);
    gl.uniform1i(program.uniform('u_fogSky'), FOG_SKY_UNITS.common);
    if (!on) return;
    const sky = FogSkies.of(fog!);
    gl.uniform4f(program.uniform('u_fogSun'), sky?.sun[0] ?? 0, sky?.sun[1] ?? 1, sky?.sun[2] ?? 0, sky ? 1 : 0);
    if (sky) {
      gl.uniform3fv(program.uniform('u_fogAirTint'), sky.tint);
      gl.uniform3fv(program.uniform('u_fogNight'), sky.night);
    }
    gl.uniform3fv(program.uniform('u_FogColor'), fog!.color.toVec3() as Float32Array);
    gl.uniform1f(program.uniform('u_FogDensity'), fog!.density);
    gl.uniform1i(program.uniform('u_fogType'), fog!.fogType);
    gl.uniform1f(program.uniform('u_FogHeightFalloff'), fog!.heightFalloff);
    gl.uniform1f(program.uniform('u_FogBaseHeight'), fog!.baseHeight);
  }

  /**
   * Builds or retrieves the appropriate shader program for rendering.
   * @param gl The WebGL2RenderingContext.
   * @param world A boolean indicating if the rendering context is for world space or screen space.
   * @returns The QuadProgram instance.
   */
  private static program(gl: WebGL2RenderingContext, world: boolean): QuadProgram {
    let programs = QuadRenderer.programs.get(gl);
    if (!programs) QuadRenderer.programs.set(gl, (programs = new Map()));
    const key = world ? 'world' : 'screen';
    let built = programs.get(key);
    if (!built) {
      const source = (uri: string) => {
        const text = withIncludes(EMBEDDED_SHADERS[uri]);
        return world ? text.replace(/^(#version[^\n]*\n)/, '$1#define WORLD\n') : text;
      };
      const program = FullscreenProgram.link(gl, source(ShaderSources.vertex.quad), source(ShaderSources.frag.quad));
      const locations = new Map<string, WebGLUniformLocation | null>();
      built = {
        program,
        uniform: (name) => {
          if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
          return locations.get(name)!;
        },
      };
      programs.set(key, built);
    }
    return built;
  }
}