// The sky as a cubemap, for surfaces that reflect it. It is taken when one of
// them is in sight, and again when the sky changes: a little each frame, into a
// second cubemap that takes the first one's place when it is complete.
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import { RenderTarget } from '../core/render/render-target';
import { CubeFilter } from './cube-filter';
import { CubeTarget } from './cube-target';
import { FACE_COUNT } from './cube-views';
import { REFLECTION_UNITS } from './reflection-units';
import { SkyCapture } from './sky-capture';
import { SkyLight } from './sky-light';
import { SkyState } from './sky-state';

/** Side of a face (texels), and the levels from the sharpest to the roughest (4 texels). */
const SIZE = 128, LEVELS = 6;

/** The least time between two captures (ms), for skies that never stop changing. */
const INTERVAL = 250;

/** One scene's cubemap of its sky. */
export class SkyReflection {
  private gl: WebGL2RenderingContext | null = null;
  private capture: SkyCapture | null = null;
  private filter: CubeFilter | null = null;
  private skyLight: SkyLight | null = null;
  private sharp: CubeTarget | null = null;
  /** What surfaces read, and the one being filled. */
  private shown: CubeTarget | null = null;
  private next: CubeTarget | null = null;
  private state: unknown[] | null = null;
  private steps: (() => void)[] = [];
  private started = -Infinity;

  /** The cubemap in use, or null before the first one. Its levels go by roughness. */
  get texture(): WebGLTexture | null {
    return this.shown?.texture ?? null;
  }

  /** The light the sky gives in each direction (`AmbientHarmonics`), or null while there is none to see. */
  get light(): Float32Array | null {
    return this.skyLight?.current ?? null;
  }

  /**
   * Sets the WebGL2RenderingContext for this reflection system.
   * @param gl The WebGL2RenderingContext.
   */
  setGl(gl: WebGL2RenderingContext): void {
    this.dispose();
    this.gl = gl;
  }

  /**
   * Brings the cubemap up to date, or a step closer, and binds it to
   * REFLECTION_UNITS.sky. Changes the bound framebuffer.
   * @param sky The renderer of the scene's sky, if it has one.
   * @param background The colour (linear) seen where there is no sky.
   * @param now The time (ms).
   * @returns How many draws it made.
   */
  update(sky: RendererBehaviour | undefined, background: ArrayLike<number>, now: number): number {
    const gl = this.gl;
    if (!gl) return 0;
    if (!this.steps.length) this.begin(SkyState.ready(sky), background, now);
    // There is nothing to show until the first one is complete.
    const steps = this.steps.splice(0, this.shown ? 1 : this.steps.length);
    if (steps.length) this.withPlainState(gl, () => steps.forEach((step) => step()));
    this.skyLight?.update(now);
    this.bind(gl);
    return steps.length;
  }

  /**
   * Releases all associated resources (capture, filter, light, targets).
   */
  dispose(): void {
    for (const part of [this.capture, this.filter, this.skyLight, this.sharp, this.shown, this.next]) part?.dispose();
    this.capture = this.filter = this.skyLight = this.sharp = this.shown = this.next = this.state = null;
    this.steps = [];
    this.started = -Infinity;
  }

  /**
   * Plans a new capture if the sky is not what it was.
   * @param sky The renderer of the scene's sky.
   * @param background The background color array.
   * @param now The current time in milliseconds.
   * @private
   */
  private begin(sky: RendererBehaviour | null, background: ArrayLike<number>, now: number): void {
    if (this.shown && now - this.started < INTERVAL) return;
    const state = SkyState.of(sky, background);
    if (SkyState.same(this.state, state)) return;
    this.state = state;
    this.started = now;
    const { capture, filter, sharp, next } = this.parts(this.gl!);
    const color = [background[0], background[1], background[2]];
    for (let face = 0; face < FACE_COUNT; face++) this.steps.push(() => capture.draw(sharp, face, sky, color));
    this.steps.push(() => {
      sharp.average();
      filter.draw(sharp, next, 0);
    });
    if (sky) this.steps.push(() => (this.skyLight ??= new SkyLight(this.gl!)).capture(sharp));
    for (let level = 1; level < LEVELS; level++) this.steps.push(() => filter.draw(sharp, next, level));
    this.steps.push(() => {
      this.next = this.shown;
      this.shown = next;
    });
  }

  /**
   * Initializes or retrieves the necessary rendering parts (capture, filter, targets).
   * @param gl The WebGL2RenderingContext.
   * @returns An object containing the initialized parts.
   * @private
   */
  private parts(gl: WebGL2RenderingContext) {
    const hdr = RenderTarget.supportsFloatColor(gl);
    return {
      capture: (this.capture ??= new SkyCapture(gl)),
      filter: (this.filter ??= new CubeFilter(gl)),
      sharp: (this.sharp ??= new CubeTarget(gl, SIZE, Math.log2(SIZE) + 1, hdr)),
      next: (this.next ??= new CubeTarget(gl, SIZE, LEVELS, hdr)),
    };
  }

  /**
   * Binds the current reflection texture to the designated reflection unit.
   * @param gl The WebGL2RenderingContext.
   * @private
   */
  private bind(gl: WebGL2RenderingContext): void {
    gl.activeTexture(gl.TEXTURE0 + REFLECTION_UNITS.sky);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texture);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Runs `draw` with nothing on that would keep pixels from being written.
   * @param gl The WebGL2RenderingContext.
   * @param draw The function containing the drawing operations to execute.
   * @private
   */
  private withPlainState(gl: WebGL2RenderingContext, draw: () => void): void {
    const on = [gl.BLEND, gl.CULL_FACE, gl.DEPTH_TEST].filter((c) => gl.isEnabled(c));
    for (const c of on) gl.disable(c);
    draw();
    for (const c of on) gl.enable(c);
  }
}