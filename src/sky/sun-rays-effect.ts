// Rays of the sun between clouds, trees and hills: a full-screen effect the
// pipeline draws before the others, only with the sun in front of the camera. It smears the
// bright sky around the sun away from it, in a picture a quarter of the side.
import { vec4 } from 'gl-matrix';
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { PostEffect } from '../core/render/post-effect';
import { RenderContext } from '../core/render/render-pass.interface';
import { RenderTarget } from '../core/render/render-target';
import type { Camera } from '../entities/camera';
import { ShaderSources } from '../shaders/shader-sources';

/** How many times smaller than the screen they are drawn. */
const SMALLER = 4;

/** How far out of the screen the sun still gives rays (in half screens from its middle). */
const OUTSIDE = 1.5;

/**
 * The sun of a sky that has rays.
 * @property {ArrayLike<number>} towards - The direction towards the sun.
 * @property {[number, number, number]} light - The light color on the clouds.
 * @property {number} strength - The overall strength of the sun rays effect.
 */
export interface SunRays {
  /** Towards it. */
  towards: ArrayLike<number>;
  /** Its light on the clouds. */
  light: readonly [number, number, number];
  strength: number;
}

/**
 * Implements the Sun Rays PostEffect, which draws a screen-space effect
 * simulating sun rays emanating from the sun towards the camera.
 * It renders the effect before other post-processing stages.
 * @extends PostEffect
 */
export class SunRaysEffect extends PostEffect {
  readonly name = 'Sun rays';
  protected readonly fragUri = ShaderSources.frag.sun_rays_add;
  private gather: FullscreenProgram | null = null;
  private small: RenderTarget[] = [];
  private rays: SunRays | null = null;
  private at: [number, number] = [0, 0];
  private seen = 0;

  /**
   * Looks for the sun.
   * @param {SunRays | null} rays - The sun ray data to check.
   * @param {Camera} camera - The camera used for projection checks.
   * @returns {boolean} Whether there is something to draw.
   */
  find(rays: SunRays | null, camera: Camera): boolean {
    this.rays = rays;
    if (!rays || rays.strength <= 0) return false;
    const at = SunRaysEffect.onScreen(rays.towards, camera);
    if (!at) return false;
    this.at = [at[0] * 0.5 + 0.5, at[1] * 0.5 + 0.5];
    const out = Math.max(Math.abs(at[0]), Math.abs(at[1])), up = (rays.towards[1] + 0.06) / 0.1;
    this.seen = Math.min(Math.max((OUTSIDE - out) / (OUTSIDE - 1), 0), 1) * Math.min(Math.max(up, 0), 1);
    return this.seen > 0;
  }

  /**
   * Where a far direction is on the screen, from -1 to 1 inside it; null: behind the camera.
   * @static
   * @param {ArrayLike<number>} towards - The direction vector.
   * @param {Camera} camera - The camera object.
   * @returns {[number, number] | null} The screen coordinates or null if behind the camera.
   */
  static onScreen(towards: ArrayLike<number>, camera: Camera): [number, number] | null {
    const p = vec4.fromValues(towards[0], towards[1], towards[2], 0);
    vec4.transformMat4(p, p, camera.viewMatrix);
    vec4.transformMat4(p, p, camera.projectionMatrix);
    return p[3] > 1e-4 ? [p[0] / p[3], p[1] / p[3]] : null;
  }

  /**
   * Renders the sun rays effect using multiple passes to gather necessary data.
   * @param {RenderContext} ctx - The rendering context.
   */
  override render(ctx: RenderContext): void {
    if (!ctx.source || !this.rays) return;
    const { gl, source } = ctx, width = source.width / SMALLER, height = source.height / SMALLER;
    for (const i of [0, 1]) (this.small[i] ??= new RenderTarget(gl, width, height, { depth: null })).resize(width, height);
    const program = (this.gather ??= new FullscreenProgram(gl, ShaderSources.frag.sun_rays)), { light } = this.rays;
    program.use();
    gl.uniform3f(program.uniform('u_sunAt'), this.at[0], this.at[1], source.width / source.height);
    for (const i of [0, 1]) {
      this.small[i].bind();
      program.bindTexture('u_depth', ctx.depth ?? null, 1);
      program.bindTexture('u_screenTexture', i ? this.small[0].colorTexture : source.colorTexture, 0);
      gl.uniform1f(program.uniform('u_bright'), i ? 0 : Math.max(0.2126 * light[0] + 0.7152 * light[1] + 0.0722 * light[2], 1e-3));
      program.draw();
    }
    super.render(ctx);
  }

  /**
   * Sets uniforms for the final rendering pass of the sun rays effect.
   * @param {FullscreenProgram} program - The fullscreen program to configure.
   * @param {RenderContext} ctx - The rendering context.
   */
  protected override setUniforms(program: FullscreenProgram, ctx: RenderContext): void {
    const { gl, frame: { camera } } = ctx, { light, strength } = this.rays!, much = strength * this.seen;
    program.bindTexture('u_depth', ctx.depth ?? null, 1);
    program.bindTexture('u_sunRays', this.small[1].colorTexture, 2);
    gl.uniform3f(program.uniform('u_sunLight'), light[0] * much, light[1] * much, light[2] * much);
    gl.uniform2f(program.uniform('u_range'), camera.nearPlane, camera.farPlane);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Cleans up resources associated with the effect, such as shaders and render targets.
   */
  override dispose(): void {
    super.dispose();
    this.gather?.dispose();
    this.gather = null;
    for (const target of this.small) target.dispose();
    this.small = [];
  }
}