// The small lumps of clouds with a volume, in a 3D picture that repeats:
// drawn once by the GPU, a slice at a time.
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { GlStateGuard } from '../props/impostor/gl-state-guard';
import { ShaderSources } from '../shaders/shader-sources';
import { SKY_NOISE_UNIT } from './sky-noise';

/** Its side (texels). */
const SIZE = 64;

/** The texture unit it is bound to while clouds are drawn: the sky's noise, the only other 3D picture, is bound again when the sky is. */
export const CLOUD_NOISE_UNIT = SKY_NOISE_UNIT;

const made = new WeakMap<WebGL2RenderingContext, WebGLTexture>();

/** The clouds' lumps, one picture per context. */
export class CloudNoise {
  /** Binds it to CLOUD_NOISE_UNIT, drawing it the first time. Leaves unit 0 active. */
  static bind(gl: WebGL2RenderingContext): void {
    const texture = made.get(gl) ?? CloudNoise.create(gl);
    gl.activeTexture(gl.TEXTURE0 + CLOUD_NOISE_UNIT);
    gl.bindTexture(gl.TEXTURE_3D, texture);
    gl.activeTexture(gl.TEXTURE0);
  }

  private static create(gl: WebGL2RenderingContext): WebGLTexture {
    const texture = gl.createTexture()!, guard = new GlStateGuard(gl), target = gl.createFramebuffer();
    made.set(gl, texture);
    gl.activeTexture(gl.TEXTURE0 + CLOUD_NOISE_UNIT);
    gl.bindTexture(gl.TEXTURE_3D, texture);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, SIZE, SIZE, SIZE);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, name, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, side, gl.REPEAT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, SIZE, SIZE);
    const program = new FullscreenProgram(gl, ShaderSources.frag.cloud_noise);
    program.use();
    for (let z = 0; z < SIZE; z++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, z);
      gl.uniform1f(program.uniform('u_slice'), (z + 0.5) / SIZE);
      program.draw();
    }
    program.dispose();
    gl.deleteFramebuffer(target);
    guard.restore();
    return texture;
  }
}
