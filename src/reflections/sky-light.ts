// The sky's light on the scene: what its cubemap gives in each direction,
// changing smoothly from one capture to the next.
import { AMBIENT_FLOATS, AmbientHarmonics } from './ambient-harmonics';
import { CubeReader } from './cube-reader';
import { CubeTarget } from './cube-target';

/** Side (texels) of the level that is added up: the light is too soft to need more. */
const SIDE = 8;

/** How long the light takes to get most of the way to a new sky's (s). */
const EASE = 0.3;

/**
 * One scene's sky light.
 * Manages the transition and sampling of ambient light captured from sky cubemaps.
 */
export class SkyLight {
  private readonly reader: CubeReader;
  private readonly shown = new Float32Array(AMBIENT_FLOATS);
  private target: Float32Array | null = null;
  private last = 0;

  /**
   * Creates an instance of SkyLight.
   * @param gl The WebGL2RenderingContext used for cube map reading.
   */
  constructor(gl: WebGL2RenderingContext) {
    this.reader = new CubeReader(gl);
  }

  /**
   * Gets the currently displayed light values.
   * @returns The current ambient light as a Float32Array, or null if no sky has been captured yet.
   */
  get current(): Float32Array | null {
    return this.target ? this.shown : null;
  }

  /**
   * Takes the light of a captured sky, its levels already averaged. Changes the bound framebuffer.
   * @param from The CubeTarget containing the captured sky data.
   */
  capture(from: CubeTarget): void {
    const level = Math.log2(from.size / SIDE);
    if (this.target) return this.reader.ask(from, level);
    // The first one at once, or the scene would start unlit.
    this.target = AmbientHarmonics.of(this.reader.now(from, level), SIDE);
    this.shown.set(this.target);
  }

  /**
   * Moves towards the newest sky.
   * @param now The time in milliseconds.
   */
  update(now: number): void {
    const faces = this.reader.take();
    if (faces) this.target = AmbientHarmonics.of(faces, SIDE);
    const step = 1 - Math.exp(-Math.max(now - this.last, 0) / 1000 / EASE);
    this.last = now;
    if (this.target) for (let i = 0; i < AMBIENT_FLOATS; i++) this.shown[i] += (this.target[i] - this.shown[i]) * step;
  }

  /**
   * Releases resources held by the SkyLight instance.
   */
  dispose(): void {
    this.reader.dispose();
    this.target = null;
  }
}