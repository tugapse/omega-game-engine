// Blurs a captured cubemap by roughness: level 0 is the sharp picture, the
// last one what the roughest surface reflects.
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { ShaderSources } from '../shaders/shader-sources';
import { CubeTarget } from './cube-target';
import { FACE_COUNT, CubeViews } from './cube-views';

/** Fills the levels of environment cubemaps. */
export class CubeFilter {
  private program: FullscreenProgram | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** The roughness a level is for. */
  static roughnessOf(level: number, levels: number): number {
    return levels > 1 ? level / (levels - 1) : 0;
  }

  /**
   * Draws one level of `to` (all its faces). Blending, culling and the depth
   * test have to be off.
   * @param from The sharp cubemap, with all its levels averaged.
   */
  draw(from: CubeTarget, to: CubeTarget, level: number): void {
    const gl = this.gl;
    const program = (this.program ??= new FullscreenProgram(gl, ShaderSources.frag.cube_filter));
    program.use();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, from.texture);
    gl.uniform1i(program.uniform('u_source'), 0);
    gl.uniform1f(program.uniform('u_sourceSize'), from.size);
    gl.uniform1f(program.uniform('u_roughness'), CubeFilter.roughnessOf(level, to.levels));
    for (let face = 0; face < FACE_COUNT; face++) {
      to.bindFace(face, level);
      gl.uniformMatrix3fv(program.uniform('u_face'), false, CubeViews.toWorld(face) as Float32Array);
      program.draw();
    }
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
  }

  dispose(): void {
    this.program?.dispose();
    this.program = null;
  }
}
