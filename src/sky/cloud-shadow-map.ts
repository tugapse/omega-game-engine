// The shadow of an atmosphere's clouds on the ground around the camera. It is
// a layer of the sky's pictures, as lit programs have no texture unit left.
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { SceneFog } from '../core/scene-fog';
import { GlStateGuard } from '../props/impostor/gl-state-guard';
import { ShaderSources } from '../shaders/shader-sources';
import { Smooth } from '../core/smooth';
import { PICTURES_SIZE } from './atmosphere-texture';
import { CLOUD_MAP_UNIT, CloudMap } from './cloud-map';

/** Its layer in the sky's pictures. */
export const CLOUD_SHADOW_LAYER = 2;

/** Its side (m), and the height of the clouds, as in glsl/sky/cloud-layers.glsl. */
const SIDE = 8192, CLOUD_HEIGHT = 1600;

/** The sun's height (its sine) under which the shadows no longer get longer, and go: glsl/sky/cloud-shadow.glsl has it too. */
const LOWEST = 0.2;

/** Represents a 4-component vector. */
type Vec4 = [number, number, number, number];

/**
 * What lit shaders need to read it.
 * @interface CloudShadow
 */
export interface CloudShadow {
  /** `u_cloudShadow`. */
  place: Vec4;
  /** Towards the sun. */
  sun: [number, number, number];
}

/** Stores the shadow data associated with a specific SceneFog instance. */
const shadows = new WeakMap<SceneFog, CloudShadow>();

/**
 * The clouds' shadow on each scene (by its fog, which every renderer has), as of the view being drawn.
 * @class CloudShadows
 */
export class CloudShadows {
  /**
   * Retrieves the stored CloudShadow for a given SceneFog.
   * @param fog The SceneFog instance.
   * @returns The CloudShadow, or null if not found.
   */
  static of(fog: SceneFog): CloudShadow | null {
    return shadows.get(fog) ?? null;
  }

  /**
   * Sets or removes the CloudShadow associated with a SceneFog instance.
   * @param fog The SceneFog instance.
   * @param shadow The CloudShadow to set, or null to remove it.
   */
  static set(fog: SceneFog, shadow: CloudShadow | null): void {
    if (shadow) shadows.set(fog, shadow);
    else shadows.delete(fog);
  }
}

/** How far (m) the map may be from where it should before it is drawn again, and how much the clouds may have changed (repeats of their map). */
const STRAY = SIDE / 16, CHANGE = 0.0005;

/**
 * Draws the shadow of one sky's clouds. Between drawings it goes along with them, as the wind takes a while to change anything.
 * @class CloudShadowMap
 */
export class CloudShadowMap {
  private program: FullscreenProgram | null = null;
  private target: WebGLFramebuffer | null = null;
  private works = true;
  /** The clouds in its middle when it was drawn (m), and how they were. */
  private middle: [number, number] = [0, 0];
  private shape: Vec4 | null = null;
  private change: [number, number] = [0, 0];

  /**
   * Creates an instance of CloudShadowMap.
   * @param gl The WebGL2RenderingContext to use for rendering operations.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Calculates the shadow strength based on the sun's height and the shadow intensity.
   * @static
   * @param sunHeight The sine of the sun's height.
   * @param shadows The base shadow intensity.
   * @returns The calculated shadow strength, clamped by the sun's height.
   */
  static strength(sunHeight: number, shadows: number): number {
    return shadows * Smooth.step(0.03, LOWEST, sunHeight);
  }

  /**
   * Calculates the slope parameters based on the sun's direction.
   * @static
   * @param sun An array-like structure containing sun direction components.
   * @returns A tuple containing the calculated slope components [x, z].
   */
  static slope(sun: ArrayLike<number>): [number, number] {
    const up = Math.max(sun[1], LOWEST);
    return [sun[0] / up, sun[2] / up];
  }

  /**
   * Draws it into its layer of `pictures` if it has to be.
   * @param pictures The texture to draw the shadow map into.
   * @param shape `SkyMotion.cloudShape`.
   * @param move `SkyMotion.cloudDrift`.
   * @returns Null when there is none to show.
   */
  update(pictures: WebGLTexture, eye: ArrayLike<number>, sun: ArrayLike<number>, shadows: number, shape: Vec4, move: Vec4): CloudShadow | null {
    const strength = CloudShadowMap.strength(sun[1], shadows);
    if (strength <= 0 || !this.works) return null;
    const slope = CloudShadowMap.slope(sun);
    // The clouds that shade height 0 at (0, 0), and those that shade the camera.
    const origin = slope.map((s, i) => s * CLOUD_HEIGHT + move[i] * 1000), wanted = slope.map((s, i) => origin[i] + eye[i * 2] - s * eye[1]);
    if (!this.fits(wanted, shape, move)) {
      const texel = SIDE / PICTURES_SIZE; // by whole ones, or the shadow would shimmer
      this.middle = [Math.round(wanted[0] / texel) * texel, Math.round(wanted[1] / texel) * texel];
      this.shape = shape;
      this.change = [move[2], move[3]];
      this.draw(pictures, shape, move);
    }
    const [x, z] = this.middle;
    return this.works ? { place: [x - origin[0], z - origin[1], 1 / SIDE, strength], sun: [sun[0], sun[1], sun[2]] } : null;
  }

  /**
   * Checks if the current state (shape, middle position, drift) matches the required state for drawing.
   * @private
   * @param wanted The desired position/shape derived from current view parameters.
   * @param shape The expected cloud shape.
   * @param move The expected cloud drift.
   * @returns True if the state matches within tolerance, false otherwise.
   */
  private fits(wanted: number[], shape: Vec4, move: Vec4): boolean {
    return !!this.shape && this.shape.every((v, i) => v === shape[i])
      && this.middle.every((v, i) => Math.abs(v - wanted[i]) < STRAY)
      && this.change.every((v, i) => Math.abs(v - move[i + 2]) < CHANGE);
  }

  /**
   * Releases all GPU resources associated with this map (program and framebuffer).
   */
  dispose(): void {
    this.program?.dispose();
    if (this.target) this.gl.deleteFramebuffer(this.target);
    this.program = this.target = null;
    this.shape = null;
  }

  /**
   * Executes the rendering pass to draw the shadow map into the target texture.
   * @private
   * @param pictures The target texture for the shadow map.
   * @param shape The cloud shape uniform data.
   * @param move The cloud movement uniform data.
   */
  private draw(pictures: WebGLTexture, shape: Vec4, move: Vec4): void {
    const { gl } = this, guard = new GlStateGuard(gl);
    if (this.target) gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    else this.works = this.attach(pictures);
    if (this.works) {
      const program = (this.program ??= new FullscreenProgram(gl, ShaderSources.frag.cloud_shadow_map));
      gl.viewport(0, 0, PICTURES_SIZE, PICTURES_SIZE);
      program.use();
      CloudMap.bind(gl);
      gl.uniform1i(program.uniform('u_cloudMap'), CLOUD_MAP_UNIT);
      gl.uniform4fv(program.uniform('u_cloudShape'), shape);
      gl.uniform4fv(program.uniform('u_cloudMove'), move);
      gl.uniform3f(program.uniform('u_around'), this.middle[0] / 1000, this.middle[1] / 1000, SIDE / 1000);
      program.draw();
    }
    guard.restore();
  }

  /**
   * Attaches the target texture to a framebuffer if it hasn't been created yet.
   * @private
   * @param pictures The texture to attach as the color buffer.
   * @returns True if the framebuffer was successfully created and is complete, false otherwise.
   */
  private attach(pictures: WebGLTexture): boolean {
    const { gl } = this;
    gl.getExtension('EXT_color_buffer_float');
    gl.bindFramebuffer(gl.FRAMEBUFFER, (this.target = gl.createFramebuffer()));
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, pictures, 0, CLOUD_SHADOW_LAYER);
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  }
}