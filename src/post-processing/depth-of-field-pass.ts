// Depth of field: half the picture with how blurred each pixel is, gathered
// over a disc and put back where it is not sharp.
import { mat4 } from 'gl-matrix';
import { PostQuality } from '../core/render/engine-quality';
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { RenderTarget } from '../core/render/render-target';
import type { Camera } from '../entities/camera';
import { ShaderSources } from '../shaders/shader-sources';
import { DepthOfFieldLook } from './post-look';
import { PostTargets } from './post-targets';

/** How many points of the disc are looked at. */
const POINTS = { full: 48, light: 20 };
/** The radius of the widest blur, as a share of the picture's height. */
const WIDEST = 0.03;

/** Blurs what is before and beyond the focus. */
export class DepthOfFieldPass {
  private programs: Record<'small' | 'near' | 'blur' | 'mix', FullscreenProgram> | null = null;
  private readonly fromClip = mat4.create();

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** Where the sharp part starts and stops, in metres from the camera. */
  static sharp(look: DepthOfFieldLook): [number, number] {
    const half = Math.max(look.range, 0) / 2, distance = Math.max(look.distance, 0);
    return [Math.max(distance - half, 0), distance + half];
  }

  /**
   * The picture seen through the lens: another one, or the same when the GPU cannot.
   * @param source The picture, in linear light.
   * @param depth Its depth.
   */
  render(source: RenderTarget, depth: WebGLTexture | null, look: DepthOfFieldLook, camera: Camera, targets: PostTargets, quality: PostQuality): RenderTarget {
    const { gl } = this, most = Math.min(look.intensity, 1) * WIDEST * source.height;
    if (most < 1 || !source.color || !RenderTarget.supportsFloatColor(gl)) return source;
    const { small, near, blur, mix } = (this.programs ??= {
      small: new FullscreenProgram(gl, ShaderSources.frag.focus_small),
      near: new FullscreenProgram(gl, ShaderSources.frag.focus_near),
      blur: new FullscreenProgram(gl, ShaderSources.frag.focus_blur),
      mix: new FullscreenProgram(gl, ShaderSources.frag.focus_mix),
    });
    mat4.invert(this.fromClip, camera.projectionMatrix);
    const width = Math.ceil(source.width / 2), height = Math.ceil(source.height / 2), side = Math.max(Math.ceil(most / 2) + 1, 4);

    const half = targets.picture('focus half', width, height, 'rgba16f');
    this.start(small, half, source, depth, look);
    small.draw();

    const squares = targets.picture('focus near', Math.ceil(width / side), Math.ceil(height / side), 'rgba16f');
    squares.bind();
    near.use();
    near.bindTexture('u_small', half.colorTexture, 0);
    gl.uniform1i(near.uniform('u_side'), side);
    near.draw();

    const blurred = targets.picture('focus blurred', width, height, 'rgba16f');
    blurred.bind();
    blur.use();
    blur.bindTexture('u_small', half.colorTexture, 0);
    blur.bindTexture('u_near', squares.colorTexture, 1);
    gl.uniform1i(blur.uniform('u_side'), side);
    gl.uniform1f(blur.uniform('u_most'), most / 2);
    gl.uniform1i(blur.uniform('u_points'), quality >= PostQuality.Full ? POINTS.full : POINTS.light);
    blur.draw();

    const result = targets.picture('focus', source.width, source.height, source.color);
    this.start(mix, result, source, depth, look);
    mix.bindTexture('u_blurred', blurred.colorTexture, 2);
    gl.uniform1f(mix.uniform('u_most'), most);
    mix.draw();
    return result;
  }

  dispose(): void {
    for (const program of Object.values(this.programs ?? {})) program.dispose();
    this.programs = null;
  }

  /** Draws into `to` with a program that reads the picture and where each pixel is. */
  private start(program: FullscreenProgram, to: RenderTarget, source: RenderTarget, depth: WebGLTexture | null, look: DepthOfFieldLook): void {
    const gl = this.gl;
    to.bind();
    program.use();
    program.bindTexture('u_screenTexture', source.colorTexture, 0);
    program.bindTexture('u_depth', depth, 1);
    gl.uniformMatrix4fv(program.uniform('u_fromClip'), false, this.fromClip as Float32Array);
    gl.uniform3f(program.uniform('u_grid'), source.width, source.height, 1);
    gl.uniform2fv(program.uniform('u_sharp'), DepthOfFieldPass.sharp(look));
  }
}
