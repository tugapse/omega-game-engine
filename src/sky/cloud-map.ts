// The picture the clouds of an atmosphere are read from: drawn once by the
// GPU, as working it out for every pixel of every frame costs far more.
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { GlStateGuard } from '../props/impostor/gl-state-guard';
import { ShaderSources } from '../shaders/shader-sources';

/** Its side (texels); glsl/sky/cloud-layers.glsl has it too. */
const SIZE = 512;

/** The texture unit it is bound to while the sky is drawn. */
export const CLOUD_MAP_UNIT = 3;

const made = new WeakMap<WebGL2RenderingContext, WebGLTexture>();

/** The clouds' picture, one per context. It repeats on both sides. */
export class CloudMap {
  /**
   * Binds the cloud map texture to the specified texture unit, drawing it the first time.
   * Leaves texture unit 0 active.
   * @param gl The WebGL2RenderingContext.
   */
  static bind(gl: WebGL2RenderingContext): void {
    const texture = made.get(gl) ?? CloudMap.create(gl);
    gl.activeTexture(gl.TEXTURE0 + CLOUD_MAP_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Creates and initializes the cloud map texture for a given WebGL2RenderingContext.
   * This involves generating the texture, setting up the framebuffer, rendering the cloud map using a fullscreen shader,
   * and generating mipmaps.
   * @param gl The WebGL2RenderingContext.
   * @returns The created WebGLTexture.
   */
  private static create(gl: WebGL2RenderingContext): WebGLTexture {
    const texture = gl.createTexture()!, guard = new GlStateGuard(gl), target = gl.createFramebuffer();
    made.set(gl, texture);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, Math.log2(SIZE) + 1, gl.RGBA8, SIZE, SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.REPEAT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, SIZE, SIZE);
    const program = new FullscreenProgram(gl, ShaderSources.frag.cloud_map);
    program.use();
    program.draw();
    program.dispose();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.deleteFramebuffer(target);
    guard.restore();
    return texture;
  }
}