// What the sky's shader needs that is the same for every pixel, worked out
// once a frame from its settings and the time.
import { mat3, quat, vec3 } from 'gl-matrix';
import { Smooth } from '../core/smooth';

/** The axis the stars turn around, like the Earth's, tilted. */
const STAR_AXIS = vec3.normalize(vec3.create(), [0.1961, 0.8825, 0.0981]);

/** The most layers of noise clouds are made of: finer ones would not be seen. */
const MAX_OCTAVES = 8;

/** The seed that leaves the clouds where they are, and where that is: a place in the noise with the sparse clouds the sky always started with. */
const PLAIN_SEED = 10, PLACE = [26.249, 1.206, 21.662];

/** How much sky the clouds' map covers with their usual size (km). */
const MAP_SPAN = 14;

/** The default `SkyboxShader.clouds.cloudTiling`. */
const TILING = 0.05;

/**
 * Turns the sky's settings into what its shader reads.
 * @class
 */
export class SkyMotion {
  /**
   * Calculates the rotation matrix for the stars based on time and speed.
   * @param {number} time The current time value.
   * @param {number} speed The rotation speed.
   * @returns {mat3} The rotation matrix.
   */
  static starRotation(time: number, speed: number): mat3 {
    return mat3.fromQuat(mat3.create(), quat.setAxisAngle(quat.create(), STAR_AXIS, -time * speed));
  }

  /**
   * Determines the visibility factor for the stars based on the sun's height.
   * @param {number} sunHeight The current height of the sun.
   * @returns {number} The fade factor (0 to 1).
   */
  static starFade(sunHeight: number): number {
    return Smooth.step(0, -0.15, sunHeight);
  }

  /**
   * Determines the glow factor around the sun based on the sun's height.
   * @param {number} sunHeight The current height of the sun.
   * @returns {number} The glow factor (0 to 1).
   */
  static sunGlow(sunHeight: number): number {
    return Smooth.step(-0.25, 0, sunHeight);
  }

  /**
   * Calculates the spatial offset of the clouds in the noise field based on wind direction and time.
   * @param {number} time The current time value.
   * @param {number} speed The wind speed.
   * @param {number} heading The wind heading in degrees (from +X to +Z).
   * @param {number} seed The cloud seed.
   * @returns {vec3} The calculated offset vector.
   */
  static cloudOffset(time: number, speed: number, heading: number, seed: number): vec3 {
    const angle = (heading * Math.PI) / 180, way = time * speed, along = way * Math.SQRT2, other = seed - PLAIN_SEED;
    // They also change shape as they go (y).
    return vec3.fromValues(PLACE[0] + other * 1.37 - along * Math.cos(angle), PLACE[1] + other * 0.73 + way, PLACE[2] + other * 1.91 - along * Math.sin(angle));
  }

  /**
   * Calculates the shape parameters for the clouds based on atmospheric settings.
   * @param {number} tiling The default tiling value.
   * @param {number} weather A value representing weather conditions (0 for sparse, 1 for covered).
   * @param {number} sparsity The cloud sparsity factor.
   * @param {number} thickness The cloud thickness factor.
   * @param {number} repetition The cloud repetition factor.
   * @returns {[number, number, number, number]} An array containing tiling, cover, thickness, and edge factor.
   */
  static cloudShape(tiling: number, weather: number, sparsity: number, thickness: number, repetition: number): [number, number, number, number] {
    const cover = Math.max((0.15 + 0.85 * weather) * (1 - sparsity), 0);
    return [tiling / TILING / MAP_SPAN, cover, thickness * (1 + weather), Math.min(0.35 + 0.05 * repetition, 0.8)];
  }

  /**
   * Calculates the size factor for the clouds based on the tiling value.
   * @param {number} tiling The current tiling value.
   * @returns {number} The cloud size factor.
   */
  static cloudSize(tiling: number): number {
    return Math.min(Math.max(TILING / Math.max(tiling, 1e-3), 0.15), 1.5);
  }

  /**
   * Calculates the drift parameters for the clouds based on time, speed, heading, and seed.
   * @param {number} time The current time value.
   * @param {number} speed The wind speed (km/s).
   * @param {number} heading The wind heading in degrees.
   * @param {number} seed The cloud seed.
   * @returns {[number, number, number, number]} An array containing X, Z, Y, and repetition drift values.
   */
  static cloudDrift(time: number, speed: number, heading: number, seed: number): [number, number, number, number] {
    const angle = (heading * Math.PI) / 180, along = time * speed;
    return [seed * 7.31 - along * Math.cos(angle), seed * 3.77 - along * Math.sin(angle), seed * 0.37 + along * 0.012, seed * 0.61 - along * 0.007];
  }

  /**
   * Determines the number of noise octaves to use for cloud generation based on repetition.
   * @param {number} repetition The cloud repetition factor.
   * @returns {number} The number of noise octaves.
   */
  static cloudOctaves(repetition: number): number {
    return Math.min(3 + Math.max(0, Math.round(repetition)), MAX_OCTAVES);
  }

  /**
   * Calculates the direction vector of the moon's light based on its phase.
   * @param {vec3} direction The direction vector from the observer to the moon.
   * @param {number} phase The moon phase (0 for full, 0.5 for new).
   * @returns {vec3} The calculated light direction vector.
   */
  static moonLight(direction: vec3, phase: number): vec3 {
    const angle = phase * Math.PI * 2;
    const right = vec3.normalize(vec3.create(), vec3.cross(vec3.create(), [0, 1, 0.0001], direction));
    const light = vec3.scale(vec3.create(), direction, Math.cos(angle));
    return vec3.normalize(light, vec3.scaleAndAdd(light, light, right, Math.sin(angle)));
  }
}