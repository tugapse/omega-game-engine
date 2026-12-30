// The last step of a view with effects: what is out of focus, then bloom, colours,
// lens and tone mapping in one pass, then its edges smoothed. It writes depth too, for what an
// editor draws over the scene.
import { AntiAliasing, PostQuality } from '../core/render/engine-quality';
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { RenderTarget } from '../core/render/render-target';
import type { Camera } from '../entities/camera';
import { ShaderSources } from '../shaders/shader-sources';
import { AutoExposurePass } from './auto-exposure-pass';
import { BloomPass } from './bloom-pass';
import { ColorBalance } from './color-balance';
import { ColorTables } from './color-tables';
import { DepthOfFieldPass } from './depth-of-field-pass';
import { GrainLook, PostLook, PostLooks } from './post-look';
import { PostTargets } from './post-targets';

/** The scene's own way of showing its light, which a look goes on top of. */
export interface ToneSettings {
  toneMapping: number;
  exposure: number;
  saturation: number;
  contrast: number;
}

/** What to finish, and how. */
export interface FinalFrame {
  /** The scene after its other effects, in linear light. */
  color: RenderTarget;
  depth: WebGLTexture | null;
  camera: Camera;
  look: PostLook | null;
  tone: ToneSettings;
  quality: PostQuality;
  antiAliasing: AntiAliasing;
  /** How many pixels of the output one of the picture covers, each way. */
  stretch: number;
  time: number;
  targets: PostTargets;
  /** Binds where the finished picture goes, with its viewport. */
  bindOutput: () => void;
}

/** What the last shader mixes in, drawn before it. */
interface Drawn {
  bloom: RenderTarget | null;
  /** One pixel: the stops the eye makes up for. */
  exposure: RenderTarget | null;
}

/** Turns the scene's light into the picture on the screen. */
export class FinalPass {
  private composite: FullscreenProgram | null = null;
  private fxaa: FullscreenProgram | null = null;
  private readonly bloom: BloomPass;
  private readonly focus: DepthOfFieldPass;
  private readonly exposure: AutoExposurePass;
  private readonly tables: ColorTables;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.bloom = new BloomPass(gl);
    this.focus = new DepthOfFieldPass(gl);
    this.exposure = new AutoExposurePass(gl);
    this.tables = new ColorTables(gl);
  }

  /** Draws the picture. Blending, culling and the depth test must be off. */
  render(frame: FinalFrame): void {
    const { gl } = this, { targets, quality } = frame;
    const look = frame.look ?? PostLooks.neutral(), more = quality >= PostQuality.Light;
    const color = look.depthOfField.intensity > 0 && more ? this.focus.render(frame.color, frame.depth, look.depthOfField, frame.camera, targets, quality) : frame.color;
    const drawn: Drawn = {
      bloom: look.bloom.intensity > 0 && more ? this.bloom.render(color, look.bloom, targets, quality < PostQuality.Full) : null,
      exposure: look.autoExposure.intensity > 0 ? this.exposure.render(color, look.autoExposure, targets, frame.time) : null,
    };
    const smooth = frame.antiAliasing === AntiAliasing.Fxaa;
    const grain = quality >= PostQuality.Full ? look.grain : null;

    const finished = smooth ? targets.picture('finished', color.width, color.height, 'rgba8') : null;
    if (finished) finished.bind();
    else this.toOutput(frame);
    this.drawComposite({ ...frame, color }, look, drawn, finished ? null : grain);
    if (finished) {
      this.toOutput(frame);
      const fxaa = (this.fxaa ??= new FullscreenProgram(gl, ShaderSources.frag.fxaa));
      fxaa.use();
      fxaa.bindTexture('u_screenTexture', finished.colorTexture, 0);
      fxaa.bindTexture('u_depth', frame.depth, 1);
      gl.uniform2f(fxaa.uniform('u_texel'), 1 / finished.width, 1 / finished.height);
      gl.uniform1f(fxaa.uniform('u_sharpen'), FinalPass.sharpness(frame.stretch));
      this.setGrain(fxaa, grain, frame.time);
      fxaa.draw();
    }
    gl.depthFunc(gl.LESS);
    // Nothing of these stays bound: the next frame draws into them.
    for (const unit of [5, 4, 3, 2, 1, 0]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_3D, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  /** How much to sharpen a picture shown that much larger: nothing at its own size, all of it from 1.5 on. */
  static sharpness(stretch: number): number {
    return Math.min(Math.max((stretch - 1) * 2, 0), 1);
  }

  dispose(): void {
    this.composite?.dispose();
    this.fxaa?.dispose();
    this.composite = this.fxaa = null;
    for (const part of [this.bloom, this.focus, this.exposure, this.tables]) part.dispose();
  }

  private toOutput(frame: FinalFrame): void {
    const gl = this.gl;
    frame.bindOutput();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    gl.depthMask(true);
  }

  private drawComposite(frame: FinalFrame, look: PostLook, { bloom, exposure }: Drawn, grain: GrainLook | null): void {
    const gl = this.gl, { color, tone } = frame, { grading, vignette } = look;
    const program = (this.composite ??= new FullscreenProgram(gl, ShaderSources.frag.composite)), at = (name: string) => program.uniform(name);
    program.use();
    program.bindTexture('u_color', color.colorTexture, 0);
    program.bindTexture('u_depth', frame.depth, 1);
    // A sampler with nothing bound reads black; the strength is 0 then anyway.
    program.bindTexture('u_bloom', bloom?.colorTexture ?? null, 2);
    const { tint, intensity } = look.bloom, strength = bloom ? intensity : 0;
    gl.uniform3f(at('u_bloomLight'), tint.r ** 2.2 * strength, tint.g ** 2.2 * strength, tint.b ** 2.2 * strength);

    gl.uniform1i(at('u_toneMapping'), tone.toneMapping);
    gl.uniform1f(at('u_exposure'), tone.exposure * 2 ** grading.exposure);
    gl.uniform1f(at('u_saturation'), tone.saturation * grading.saturation);
    gl.uniform1f(at('u_contrast'), tone.contrast * grading.contrast);
    gl.uniformMatrix3fv(at('u_balance'), false, ColorBalance.matrix(grading.temperature, grading.tint) as Float32Array);
    gl.uniform3fv(at('u_shadows'), ColorBalance.zone(grading.shadows, grading.shadowsLevel));
    gl.uniform3fv(at('u_midtones'), ColorBalance.zone(grading.midtones, grading.midtonesLevel));
    gl.uniform3fv(at('u_highlights'), ColorBalance.zone(grading.highlights, grading.highlightsLevel));

    const round = 1 + (color.width / color.height - 1) * vignette.roundness;
    gl.uniform4f(at('u_vignette'), vignette.intensity * 3, Math.max(vignette.smoothness, 0.01) * 5, round, 0);
    gl.uniform3f(at('u_vignetteColor'), vignette.color.r ** 2.2, vignette.color.g ** 2.2, vignette.color.b ** 2.2);
    gl.uniform1f(at('u_aberration'), frame.quality >= PostQuality.Full ? look.aberration.intensity * 0.06 : 0);
    this.setGrain(program, grain, frame.time);
    program.bindTexture('u_adapted', exposure?.colorTexture ?? null, 3);
    gl.uniform1f(at('u_adaptation'), exposure ? look.autoExposure.intensity : 0);
    this.setTables(program, look);
    program.draw();
  }

  private setTables(program: FullscreenProgram, look: PostLook): void {
    const gl = this.gl;
    const amounts = ['u_tableA', 'u_tableB'].map((name, i) => {
      const table = look.colorTables[i], texture = table ? this.tables.get(table.texture) : null;
      program.bindTexture(name, texture, 4 + i, gl.TEXTURE_3D);
      return texture ? Math.min(table.intensity, 1) : 0;
    });
    gl.uniform2fv(program.uniform('u_tables'), amounts);
  }

  private setGrain(program: FullscreenProgram, grain: GrainLook | null, time: number): void {
    // A new pattern 24 times a second, whatever the frame rate.
    this.gl.uniform3f(program.uniform('u_grain'), grain?.intensity ?? 0, Math.max(grain?.size ?? 1, 0.5), Math.floor(time * 24) % 1000);
  }
}
