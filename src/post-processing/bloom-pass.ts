// Bloom: what is bright, made smaller and smaller and then put together again
// from the smallest up, each size mixed with the next.
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { RenderTarget } from '../core/render/render-target';
import { ShaderSources } from '../shaders/shader-sources';
import { BloomLook } from './post-look';
import { PostTargets } from './post-targets';

const MAX_LEVELS = 7;

/** Draws the light that bright things spill. */
export class BloomPass {
  private down: FullscreenProgram | null = null;
  private up: FullscreenProgram | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** How many sizes a picture is taken through, down to a few pixels. */
  static levels(width: number, height: number): number {
    return Math.min(Math.max(Math.floor(Math.log2(Math.max(Math.min(width, height), 1))) - 1, 1), MAX_LEVELS);
  }

  /**
   * Draws the bloom of a picture; it is still to be added to it.
   * @param source The picture, in linear light.
   * @param light Starts from a quarter of the size instead of half: cheaper.
   */
  render(source: RenderTarget, look: BloomLook, targets: PostTargets, light: boolean): RenderTarget {
    const gl = this.gl, smaller = light ? 4 : 2, width = source.width / smaller, height = source.height / smaller;
    const sizes = targets.pyramid(width, height, BloomPass.levels(width, height), RenderTarget.supportsFloatColor(gl) ? 'rgba16f' : 'rgba8');
    const down = (this.down ??= new FullscreenProgram(gl, ShaderSources.frag.bloom_down));
    down.use();
    gl.uniform2f(down.uniform('u_threshold'), look.threshold, Math.max(look.threshold * look.softness, 1e-4));
    let from = source;
    sizes.forEach((to, i) => {
      to.bind();
      down.bindTexture('u_screenTexture', from.colorTexture, 0);
      gl.uniform2f(down.uniform('u_texel'), 1 / from.width, 1 / from.height);
      gl.uniform1i(down.uniform('u_first'), i ? 0 : 1);
      down.draw();
      from = to;
    });

    const up = (this.up ??= new FullscreenProgram(gl, ShaderSources.frag.bloom_up));
    up.use();
    gl.uniform1f(up.uniform('u_scatter'), Math.min(Math.max(look.scatter, 0), 1));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (let i = sizes.length - 1; i > 0; i--) {
      sizes[i - 1].bind();
      up.bindTexture('u_screenTexture', sizes[i].colorTexture, 0);
      gl.uniform2f(up.uniform('u_texel'), 1 / sizes[i].width, 1 / sizes[i].height);
      up.draw();
    }
    gl.disable(gl.BLEND);
    return sizes[0];
  }

  dispose(): void {
    this.down?.dispose();
    this.up?.dispose();
    this.down = this.up = null;
  }
}
