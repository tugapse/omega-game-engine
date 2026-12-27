// Automatic exposure: how bright the view is on average, and an eye that gets
// used to it. Nothing is read back from the GPU: the value stays in a picture
// of one pixel, which the last shader reads.
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { RenderTarget } from '../core/render/render-target';
import { ShaderSources } from '../shaders/shader-sources';
import { AutoExposureLook } from './post-look';
import { PostTargets } from './post-targets';

/** The sides of the pictures the light is averaged through. */
const SIDES = [64, 16, 4];

/** Works out how much brighter or darker a view has to be. */
export class AutoExposurePass {
  private shrink: FullscreenProgram | null = null;
  private adapt: FullscreenProgram | null = null;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * How much of the way to the new light the eye goes in a frame.
   * @param seconds Since the last one; null the first time, when it goes all of it.
   */
  static part(seconds: number | null, speed: number): number {
    return seconds === null ? 1 : 1 - Math.exp(-3 * Math.max(speed, 0) * Math.max(seconds, 0));
  }

  /**
   * One pixel with the stops to make up for; null when the GPU cannot.
   * @param source The picture, in linear light.
   * @param time Now, in seconds.
   */
  render(source: RenderTarget, look: AutoExposureLook, targets: PostTargets, time: number): RenderTarget | null {
    const { gl } = this, eye = targets.adaptation;
    if (!RenderTarget.supportsFloatColor(gl)) return null;
    const shrink = (this.shrink ??= new FullscreenProgram(gl, ShaderSources.frag.light_shrink));
    shrink.use();
    let from = source;
    for (const side of SIDES) {
      const to = targets.picture(`light ${side}`, side, side, 'rgba16f');
      to.bind();
      shrink.bindTexture('u_screenTexture', from.colorTexture, 0);
      gl.uniform2f(shrink.uniform('u_step'), 0.25 / side, 0.25 / side);
      gl.uniform1i(shrink.uniform('u_first'), from === source ? 1 : 0);
      shrink.draw();
      from = to;
    }

    const adapt = (this.adapt ??= new FullscreenProgram(gl, ShaderSources.frag.light_adapt));
    const [before, now] = [eye.latest, 1 - eye.latest].map((i) => targets.picture(`eye ${i}`, 1, 1, 'rgba16f'));
    now.bind();
    adapt.use();
    adapt.bindTexture('u_light', from.colorTexture, 0);
    adapt.bindTexture('u_before', before.colorTexture, 1);
    gl.uniform2f(adapt.uniform('u_most'), Math.max(look.darken, 0), Math.max(look.brighten, 0));
    gl.uniform1f(adapt.uniform('u_part'), AutoExposurePass.part(eye.at === null ? null : time - eye.at, look.speed));
    adapt.draw();
    eye.latest = 1 - eye.latest;
    eye.at = time;
    return now;
  }

  dispose(): void {
    this.shrink?.dispose();
    this.adapt?.dispose();
    this.shrink = this.adapt = null;
  }
}
