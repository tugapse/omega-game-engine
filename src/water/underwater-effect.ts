// The look of everything while the camera is under water: a full-screen effect
// the pipeline draws before the others, only while a water reaches the lens.
import { mat4, vec3 } from 'gl-matrix';
import { FullscreenProgram } from '../core/render/fullscreen-program';
import { PostEffect } from '../core/render/post-effect';
import { RenderContext } from '../core/render/render-pass.interface';
import type { Camera } from '../entities/camera';
import type { Light } from '../entities/lights/light';
import type { Scene } from '../entities/scene';
import { EntityType } from '../enums/entity-type.enum';
import { AmbientHarmonics } from '../reflections/ambient-harmonics';
import { ShaderSources } from '../shaders/shader-sources';
import { UnderwaterSource } from './underwater-source';
import { WaterBehaviour } from './water-behaviour';
import { WaterVolumeBehaviour } from './water-volume-behaviour';

const UP = [0, 1, 0];
/** The sun's height (its sine) at which its light goes through the surface whole. */
const FULL_SUN = 0.2;

/** The light that reaches a surface of water. */
interface WaterLight {
  sky: [number, number, number];
  sun: [number, number, number];
  toSun: vec3;
}

/**
 * Implements a post-processing effect to simulate the visual appearance of being underwater.
 * This effect is applied only when the camera is within the water volume.
 */
export class UnderwaterEffect extends PostEffect {
  readonly name = 'Underwater';
  protected readonly fragUri = ShaderSources.frag.underwater;
  private water: UnderwaterSource | null = null;
  private readonly fromClip = mat4.create();
  private readonly toSheet = mat4.create();

  /**
   * Looks for the water the camera is in, even if only partly.
   * @param scene The scene containing all objects.
   * @param camera The camera whose position is being checked.
   * @returns Whether there is one, and so something to draw.
   */
  find(scene: Scene, camera: Camera): boolean {
    this.water = null;
    const eye = camera.transform.worldPosition;
    for (const entity of scene.objects) {
      if (!entity.active || !entity.show || !entity.behaviours.length) continue;
      // The engine's water, or the volume under a surface of one's own (a graph's).
      const water: UnderwaterSource | undefined = entity.getBehaviour(WaterBehaviour) ?? entity.getBehaviour(WaterVolumeBehaviour);
      if (water?.active && water.underwater > 0 && UnderwaterEffect.reaches(water, eye, camera.nearPlane)) {
        this.water = water;
        return true;
      }
    }
    return false;
  }

  /**
   * Whether the lens, a little around the eye, touches the water.
   * @param water The water source to check against.
   * @param eye The camera's eye position.
   * @param near The camera's near plane distance.
   * @returns True if the lens touches the water, false otherwise.
   */
  private static reaches(water: UnderwaterSource, eye: vec3, near: number): boolean {
    // Not worth working out the waves when it is clearly above them.
    const lens = near * 3;
    if (eye[1] - lens > water.levelHeight + Math.abs(water.waveHeight)) return false;
    return water.isUnder([eye[0], eye[1] - lens, eye[2]]);
  }

  /**
   * Sets all necessary uniforms for the underwater shader program.
   * @param program The fullscreen rendering program.
   * @param ctx The rendering context containing frame data and GL state.
   */
  protected override setUniforms(program: FullscreenProgram, ctx: RenderContext): void {
    const gl = ctx.gl, w = this.water!, camera = ctx.frame.camera, at = (name: string) => program.uniform(name);
    const color = (name: string, c: ArrayLike<number>) => gl.uniform3f(at(name), c[0], c[1], c[2]);
    program.bindTexture('u_depth', ctx.depth ?? null, 1);

    // Around the camera: its view without where it is.
    const view = mat4.clone(camera.viewMatrix);
    view[12] = view[13] = view[14] = 0;
    mat4.invert(this.fromClip, mat4.multiply(this.fromClip, camera.projectionMatrix, view));
    gl.uniformMatrix4fv(at('u_fromClip'), false, this.fromClip as Float32Array);
    color('u_eye', camera.transform.worldPosition);
    gl.uniform1f(at('u_time'), ctx.frame.time % 3600);

    mat4.invert(this.toSheet, w.sheetMatrix);
    gl.uniformMatrix4fv(at('u_toSheet'), false, this.toSheet as Float32Array);
    gl.uniform1f(at('u_level'), w.levelHeight);
    gl.uniform1f(at('u_cell'), w.cell);
    gl.uniform4fv(at('u_waves[0]'), w.waves.packed);
    gl.uniform1f(at('u_waveCrest'), w.waves.crest);

    color('u_shallowColor', w.shallowColor.toVec3());
    color('u_deepColor', w.deepColor.toVec3());
    const light = UnderwaterEffect.light(ctx.frame.lights, ctx.skyLight);
    color('u_skyLight', light.sky);
    color('u_sunLight', light.sun);
    color('u_toSun', light.toSun);
    gl.uniform4f(at('u_look'), Math.min(w.underwater, 1), w.underwaterSight, w.underwaterSway, w.colorDepth);
    gl.uniform2f(at('u_rays'), w.caustics, w.sunRays);
  }

  /**
   * Calculates the light properties (sky color, sun direction/color) that reach the water surface.
   * @param lights An array of all active lights in the scene.
   * @param skyLight Optional ambient light data from the sky.
   * @returns A WaterLight object containing the necessary light parameters.
   */
  static light(lights: readonly Light[], skyLight?: Float32Array | null): WaterLight {
    const out: WaterLight = { sky: skyLight ? AmbientHarmonics.at(skyLight, UP) : [0, 0, 0], sun: [0, 0, 0], toSun: vec3.fromValues(0, 1, 0) };
    const ambient = lights.find((l) => l.entityType === EntityType.LIGHT_AMBIENT)?.color;
    if (ambient) out.sky = [out.sky[0] + ambient.r, out.sky[1] + ambient.g, out.sky[2] + ambient.b];
    else if (!skyLight) out.sky = [0.2, 0.2, 0.2];
    let strongest = 0;
    for (const light of lights) {
      if (light.entityType !== EntityType.LIGHT_DIRECTIONAL) continue;
      const toSun = vec3.negate(vec3.create(), (light as unknown as { direction: vec3 }).direction);
      const c = light.color, through = c.a * Math.min(Math.max(toSun[1] / FULL_SUN, 0), 1);
      const strength = (c.r + c.g + c.b) * through;
      if (strength <= strongest) continue;
      strongest = strength;
      out.sun = [c.r * through, c.g * through, c.b * through];
      out.toSun = toSun;
    }
    return out;
  }
}