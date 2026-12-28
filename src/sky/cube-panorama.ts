// A cubemap as a picture of the whole sky, so that a sky drawn from one turns,
// shines and lights the scene like any other picture.
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { GlStateGuard } from '../props/impostor/gl-state-guard';
import { ShaderSources } from '../shaders/shader-sources';

/** Makes the picture of a cubemap. */
export class CubePanorama {
  /**
   * @param cube The cubemap, read by directions of the world.
   * @param width The picture's width; it is half as high.
   * @returns An sRGB texture with its smaller levels.
   */
  static make(gl: WebGL2RenderingContext, cube: WebGLTexture, width: number): WebGLTexture {
    const texture = gl.createTexture()!, guard = new GlStateGuard(gl), target = gl.createFramebuffer(), height = width / 2;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(width)) + 1, gl.SRGB8_ALPHA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, width, height);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
    const program = new FullscreenProgram(gl, ShaderSources.frag.cube_panorama);
    program.use();
    gl.uniform1i(program.uniform('u_cube'), 0);
    gl.uniform2f(program.uniform('u_size'), width, height);
    program.draw();
    program.dispose();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.deleteFramebuffer(target);
    guard.restore();
    return texture;
  }
}
