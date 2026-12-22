import { mat4 } from 'gl-matrix';
import { Camera, CameraType } from '../../entities/camera';
import { Light } from '../../entities/lights/light';
import { SceneEntity } from '../../entities';
import { RendererBehaviour } from '../../behaviours';
import { RenderTarget } from '../../core/render/render-target';
import { EMBEDDED_SHADERS } from '../../shaders/embedded-shaders';
import { ShaderSources } from '../../shaders/shader-sources';
import { SpriteRendererBehaviour } from '../sprite-renderer-behaviour';
import { TilemapBehaviour } from '../tilemap-behaviour';
import { SpriteShapeBehaviour } from '../sprite-shape-behaviour';
import { Shadows2DArea } from './shadows-2d-area';
import { Shadows2DLights } from './shadows-2d-lights';
import { Shadows2DState } from './shadows-2d-state';

/** The mask's pixels on its longer side. */
const MASK_SIZE = 1024;

type Caster2D = SpriteRendererBehaviour | TilemapBehaviour | SpriteShapeBehaviour;

interface OccluderProgram {
  program: WebGLProgram;
  position: number;
  uv: number;
  area: WebGLUniformLocation | null;
  world: WebGLUniformLocation | null;
  mainTex: WebGLUniformLocation | null;
  uvScale: WebGLUniformLocation | null;
  uvOffset: WebGLUniformLocation | null;
  textured: WebGLUniformLocation | null;
}

/**
 * 2D shadows: before a frame is drawn, the pictures of the 2D renderers that
 * cast shadows (`castShadows2D`) are drawn into an occlusion mask around the
 * camera. Lit sprites, tiles and shapes then walk from each pixel to every
 * light that casts shadows through that mask (sprite.frag). With no caster or
 * no such light, nothing is drawn and the sprites skip the walk.
 */
export class Shadows2DPass {
  private _target: RenderTarget | null = null;
  private _program: OccluderProgram | null = null;
  private readonly _area = mat4.create();

  constructor(private readonly _gl: WebGL2RenderingContext) { }

  /** Draws the mask for what `camera` sees, or turns 2D shadows off for the frame. */
  render(objects: readonly SceneEntity[], lights: readonly Light[], camera: Camera): void {
    Shadows2DState.off();
    const strengths = Shadows2DLights.strengths(lights);
    if (!strengths.casting.length) return;
    const casters = Shadows2DPass.casters(objects);
    if (!casters.length) return;

    const p = camera.transform.worldPosition;
    const halfHeight = camera.cameraType === CameraType.ORTHOGRAPHIC
      ? camera.orthoSize
      : Math.tan((camera.fieldOfView * Math.PI) / 360) * Math.abs(p[2]);
    const area = Shadows2DArea.around(Shadows2DArea.view(p[0], p[1], halfHeight, camera.aspectRatio), strengths.casting);
    const [width, height] = Shadows2DArea.pixels(area, MASK_SIZE);

    const gl = this._gl;
    const target = this.target(width, height);
    const program = this.program();
    const previous = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
    const viewport = gl.getParameter(gl.VIEWPORT) as Int32Array;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.useProgram(program.program);
    mat4.ortho(this._area, area.x, area.x + area.width, area.y, area.y + area.height, -1000, 1000);
    gl.uniformMatrix4fv(program.area, false, this._area as Float32Array);
    for (const { entity, renderer } of casters) this.draw(program, entity, renderer);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, previous);
    gl.viewport(viewport[0], viewport[1], viewport[2], viewport[3]);

    Shadows2DState.texture = target.colorTexture;
    Shadows2DState.area = area;
    Shadows2DState.point = strengths.point;
    Shadows2DState.spot = strengths.spot;
    Shadows2DState.on = true;
  }

  destroy(): void {
    this._target?.dispose();
    this._target = null;
    if (this._program) this._gl.deleteProgram(this._program.program);
    this._program = null;
    Shadows2DState.off();
  }

  /** The shown 2D renderers that cast shadows. */
  static casters(objects: readonly SceneEntity[]): { entity: SceneEntity; renderer: Caster2D }[] {
    const found: { entity: SceneEntity; renderer: Caster2D }[] = [];
    for (const entity of objects) {
      if (!entity.active || !entity.show) continue;
      const renderer = entity.getBehaviour(RendererBehaviour);
      const flat = renderer instanceof SpriteRendererBehaviour || renderer instanceof TilemapBehaviour || renderer instanceof SpriteShapeBehaviour;
      if (flat && renderer.active && renderer.castShadows2D) found.push({ entity, renderer });
    }
    return found;
  }

  private draw(program: OccluderProgram, entity: SceneEntity, renderer: Caster2D): void {
    const gl = this._gl;
    // Up to date even when out of sight (not drawn yet this frame, or ever).
    renderer.beforeRender();
    const buffers = renderer.shader?.buffers;
    if (!buffers?.position || !renderer.indexCount) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.position);
    gl.vertexAttribPointer(program.position, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(program.position);
    const texture = renderer instanceof SpriteShapeBehaviour ? null : renderer.material?.mainTex;
    const textured = !!texture?.glTexture && !!buffers.uv && program.uv >= 0;
    if (textured) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv!);
      gl.vertexAttribPointer(program.uv, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(program.uv);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture!.glTexture);
      gl.uniform1i(program.mainTex, 0);
      const m = renderer.material;
      gl.uniform2f(program.uvScale, m.uvScale.x, m.uvScale.y);
      gl.uniform2f(program.uvOffset, m.uvOffset.x, m.uvOffset.y);
    }
    gl.uniform1i(program.textured, textured ? 1 : 0);
    gl.uniformMatrix4fv(program.world, false, entity.transform.modelMatrix as Float32Array);
    if (buffers.indices) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.indices);
    gl.drawElements(gl.TRIANGLES, renderer.indexCount, renderer.shader!.indexType, 0);
    gl.disableVertexAttribArray(program.position);
    if (textured) gl.disableVertexAttribArray(program.uv);
  }

  private target(width: number, height: number): RenderTarget {
    if (!this._target) this._target = new RenderTarget(this._gl, width, height, { color: 'rgba8', depth: null });
    else if (this._target.width !== width || this._target.height !== height) this._target.resize(width, height);
    return this._target;
  }

  private program(): OccluderProgram {
    if (this._program) return this._program;
    const gl = this._gl;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Shadows2DPass: ${gl.getShaderInfoLog(shader)}`);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, EMBEDDED_SHADERS[ShaderSources.vertex.occluder]));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, EMBEDDED_SHADERS[ShaderSources.frag.occluder]));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Shadows2DPass: ${gl.getProgramInfoLog(program)}`);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    this._program = {
      program,
      position: gl.getAttribLocation(program, 'a_position'),
      uv: gl.getAttribLocation(program, 'a_uv'),
      area: uniform('u_area'),
      world: uniform('u_worldMatrix'),
      mainTex: uniform('u_mainTex'),
      uvScale: uniform('u_uvScale'),
      uvOffset: uniform('u_uvOffset'),
      textured: uniform('u_textured'),
    };
    return this._program;
  }
}
