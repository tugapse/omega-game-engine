// Contact shadows: the shade in corners and where things touch, from the depth
// of what is solid, multiplied over the picture before the transparent things.
import { mat4 } from 'gl-matrix';
import { PostQuality } from '../core/render/engine-quality';
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { RenderTarget } from '../core/render/render-target';
import type { SceneFog } from '../core/scene-fog';
import { Camera, CameraType } from '../entities/camera';
import { ShaderSources } from '../shaders/shader-sources';
import { OcclusionLook } from './post-look';
import { PostTargets } from './post-targets';

/** How many points around each pixel are looked at. */
const POINTS = { full: 16, light: 8 };

/** Shades corners and creases. */
export class OcclusionPass {
  private programs: Record<'half' | 'shade' | 'blur' | 'grow', FullscreenProgram> | null = null;
  private readonly fromClip = mat4.create();

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Shades what is in the target so far, and leaves it bound. Blending, culling and the depth test must be off.
   * @param target What is solid, and the sky.
   * @param fog The scene's fog: what it hides gets no shade.
   */
  render(target: RenderTarget, look: OcclusionLook, camera: Camera, fog: SceneFog | null, targets: PostTargets, quality: PostQuality): void {
    const { gl } = this;
    // The depth of each point does not fit in a plain colour.
    if (!RenderTarget.supportsFloatColor(gl)) return;
    const programs = (this.programs ??= {
      half: new FullscreenProgram(gl, ShaderSources.frag.half_depth),
      shade: new FullscreenProgram(gl, ShaderSources.frag.occlusion),
      blur: new FullscreenProgram(gl, ShaderSources.frag.occlusion_blur),
      grow: new FullscreenProgram(gl, ShaderSources.frag.occlusion_grow),
    });
    target.resolve(false);
    mat4.invert(this.fromClip, camera.projectionMatrix);
    const width = Math.ceil(target.width / 2), height = Math.ceil(target.height / 2);
    const [one, two] = ['shade', 'shade blur'].map((name) => targets.picture(name, width, height, 'rgba16f'));

    const depth = targets.smallDepth(width, height);
    depth.bind();
    programs.half.use();
    programs.half.bindTexture('u_depth', target.depthTexture, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    gl.depthMask(true);
    programs.half.draw();
    gl.depthFunc(gl.LESS);
    gl.disable(gl.DEPTH_TEST);

    one.bind();
    this.readDepth(programs.shade, depth.depthTexture, target, 2);
    const at = (name: string) => programs.shade.uniform(name);
    gl.uniform2f(at('u_look'), look.intensity, Math.max(look.radius, 0.01));
    gl.uniform1f(at('u_scale'), camera.projectionMatrix[5] * height * 0.5);
    gl.uniform1i(at('u_flat'), camera.cameraType === CameraType.ORTHOGRAPHIC ? 1 : 0);
    // What one step of the depth is worth, one metre away: less and less exact further out.
    gl.uniform1f(at('u_step'), camera.cameraType === CameraType.ORTHOGRAPHIC ? 0 : 2 ** -24 / camera.nearPlane);
    gl.uniform1i(at('u_points'), quality >= PostQuality.Full ? POINTS.full : POINTS.light);
    gl.uniform3f(at('u_fog'), fog?.enabled ? 1 : 0, fog?.fogType ?? 0, fog?.density ?? 0);
    programs.shade.draw();

    programs.blur.use();
    for (const [from, to, x, y] of [[one, two, 1, 0], [two, one, 0, 1]] as const) {
      to.bind();
      programs.blur.bindTexture('u_shade', from.colorTexture, 0);
      gl.uniform2i(programs.blur.uniform('u_axis'), x, y);
      programs.blur.draw();
    }

    target.bindColor();
    this.readDepth(programs.grow, target.depthTexture, target, 1);
    programs.grow.bindTexture('u_shade', one.colorTexture, 1);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE);
    programs.grow.draw();
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND);
    for (const unit of [1, 0]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    target.bind();
  }

  dispose(): void {
    for (const program of Object.values(this.programs ?? {})) program.dispose();
    this.programs = null;
  }

  /** Takes up a program that reads a depth: the whole picture's, or one pixel in every `apart` each way. */
  private readDepth(program: FullscreenProgram, depth: WebGLTexture | null, whole: RenderTarget, apart: number): void {
    program.use();
    program.bindTexture('u_depth', depth, 0);
    this.gl.uniform3f(program.uniform('u_grid'), whole.width, whole.height, apart);
    this.gl.uniformMatrix4fv(program.uniform('u_fromClip'), false, this.fromClip as Float32Array);
  }
}
