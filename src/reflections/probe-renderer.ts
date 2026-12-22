// Takes the reflection probes' photographs: one face a frame, then a blurred
// level a frame, so that no frame pays for a whole probe.
import { vec3 } from 'gl-matrix';
import { RenderTarget } from '../core/render/render-target';
import type { Scene } from '../entities/scene';
import { CubeFilter } from './cube-filter';
import { CubeTarget } from './cube-target';
import { FACE_COUNT } from './cube-views';
import { FaceCamera } from './face-camera';
import { ProbeSchedule } from './probe-schedule';
import { ProbeUpdate, ReflectionProbe } from './reflection-probe';

/** The levels of a probe's cubemap, as the sky's. */
const LEVELS = 6;

/** Draws the scene as a camera sees it and returns where. `ownShadows`: with the shadows around it, not the last view's. */
export type DrawScene = (camera: FaceCamera, size: number, ownShadows: boolean) => RenderTarget;

/**
 * Photographs the probes of one scene.
 * @class
 */
export class ProbeRenderer {
  private gl: WebGL2RenderingContext | null = null;
  private filter: CubeFilter | null = null;
  private sharp: CubeTarget | null = null;
  private spare: CubeTarget | null = null;
  private schedule = new ProbeSchedule();
  private camera: FaceCamera | null = null;
  private steps: (() => void)[] = [];

  /**
   * Sets the WebGL2 rendering context for the renderer.
   * @param gl The WebGL2RenderingContext.
   */
  setGl(gl: WebGL2RenderingContext): void {
    this.dispose();
    this.gl = gl;
  }

  /**
   * Retrieves all active ReflectionProbes within a given scene.
   * @param scene The scene to inspect for probes.
   * @returns An array of active ReflectionProbe instances.
   */
  static of(scene: Scene): ReflectionProbe[] {
    const probes: ReflectionProbe[] = [];
    for (const e of scene.objects) {
      const probe = e.active && e.behaviours.length ? e.getBehaviour(ReflectionProbe) : null;
      if (probe?.active) probes.push(probe);
    }
    return probes;
  }

  /**
   * Takes the next step of the photographs that are due. Changes the bound framebuffer.
   * @param scene The current scene state.
   * @param probes The array of reflection probes to process.
   * @param now The current time value.
   * @param planes The frustum planes defining the view area.
   * @param draw A function defining how to draw the scene from a camera's perspective.
   * @returns Whether any rendering step was executed.
   */
  step(scene: Scene, probes: readonly ReflectionProbe[], now: number, planes: Float32Array, draw: DrawScene): boolean {
    if (!this.gl) return false;
    this.schedule.frame();
    if (!this.steps.length) {
      const probe = this.schedule.next(probes, scene.objects, now, planes);
      if (probe) this.begin(this.gl, probe, now, draw);
    }
    const step = this.steps.shift();
    step?.();
    return !!step;
  }

  /**
   * Cleans up all allocated resources (filters, targets, etc.) associated with the renderer.
   */
  dispose(): void {
    for (const part of [this.filter, this.sharp, this.spare]) part?.dispose();
    this.filter = this.sharp = this.spare = null;
    this.steps = [];
    this.schedule = new ProbeSchedule();
  }

  /**
   * Initializes the rendering process for a specific probe, setting up all necessary targets and steps.
   * @param gl The WebGL2 rendering context.
   * @param probe The reflection probe being rendered.
   * @param now The current time.
   * @param draw The scene drawing function.
   * @private
   */
  private begin(gl: WebGL2RenderingContext, probe: ReflectionProbe, now: number, draw: DrawScene): void {
    this.schedule.begin(probe, now);
    const size = Math.min(512, Math.max(64, 2 ** Math.round(Math.log2(probe.resolution || 128))));
    const hdr = RenderTarget.supportsFloatColor(gl);
    const eye = vec3.clone(probe.parent.transform.worldPosition), range = probe.range.value;
    const ownShadows = probe.updateMode !== ProbeUpdate.Frames || !probe.cube;
    const filter = (this.filter ??= new CubeFilter(gl)), camera = (this.camera ??= new FaceCamera());
    const sharp = (this.sharp = ProbeRenderer.sized(gl, this.sharp, size, Math.log2(size) + 1, hdr));
    const cube = (this.spare = ProbeRenderer.sized(gl, this.spare, size, LEVELS, hdr));
    for (let face = 0; face < FACE_COUNT; face++) this.steps.push(() => {
      camera.aim(face, eye, range);
      const drawn = draw(camera, size, ownShadows);
      sharp.copyFace(face, drawn);
    });
    this.steps.push(() => sharp.average());
    for (let level = 0; level < LEVELS; level++) this.steps.push(() => this.plain(gl, () => filter.draw(sharp, cube, level)));
    this.steps.push(() => {
      // It may have gone away meanwhile.
      if (!probe.parent) return;
      this.spare = probe.cube;
      probe.cube = cube;
      vec3.copy(probe.eye, eye);
    });
  }

  /**
   * Creates or reuses a CubeTarget, ensuring it matches the required size.
   * @param gl The WebGL2 rendering context.
   * @param had The existing CubeTarget instance, if available.
   * @param size The desired resolution size.
   * @param levels The number of mipmap levels.
   * @param hdr Whether the target should support High Dynamic Range.
   * @returns A CubeTarget instance matching the criteria.
   * @static
   */
  private static sized(gl: WebGL2RenderingContext, had: CubeTarget | null, size: number, levels: number, hdr: boolean): CubeTarget {
    if (had && had.size === size) return had;
    had?.dispose();
    return new CubeTarget(gl, size, levels, hdr);
  }

  /**
   * Runs the drawing function while disabling depth testing and blending to ensure no pixels are written unintentionally.
   * @param gl The WebGL2 rendering context.
   * @param draw The function that performs the drawing operation.
   * @private
   */
  private plain(gl: WebGL2RenderingContext, draw: () => void): void {
    const on = [gl.BLEND, gl.CULL_FACE, gl.DEPTH_TEST].filter((c) => gl.isEnabled(c));
    for (const c of on) gl.disable(c);
    draw();
    for (const c of on) gl.enable(c);
  }
}