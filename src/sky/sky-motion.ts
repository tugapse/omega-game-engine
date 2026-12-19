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

/** Turns the sky's settings into what its shader reads. */
export class SkyMotion {
  /** The stars' turn. */
  static starRotation(time: number, speed: number): mat3 {
    return mat3.fromQuat(mat3.create(), quat.setAxisAngle(quat.create(), STAR_AXIS, -time * speed));
  }

  /** How much the stars show: they come out little by little as the sun goes under the horizon. */
  static starFade(sunHeight: number): number {
    return Smooth.step(0, -0.15, sunHeight);
  }

  /** How much light there is around the sun: it lasts a while after it sets. */
  static sunGlow(sunHeight: number): number {
    return Smooth.step(-0.25, 0, sunHeight);
  }

  /**
   * Where the clouds are in their noise.
   * @param heading Where the wind takes them (degrees, from +X to +Z).
   */
  static cloudOffset(time: number, speed: number, heading: number, seed: number): vec3 {
    const angle = (heading * Math.PI) / 180, way = time * speed, along = way * Math.SQRT2, other = seed - PLAIN_SEED;
    // They also change shape as they go (y).
    return vec3.fromValues(PLACE[0] + other * 1.37 - along * Math.cos(angle), PLACE[1] + other * 0.73 + way, PLACE[2] + other * 1.91 - along * Math.sin(angle));
  }

  /**
   * For the clouds of an atmosphere: the map's repeats per km, how much of the
   * sky they cover, their thickness and how eaten their edges are.
   * @param weather 0 a few clouds, 1 all covered.
   */
  static cloudShape(tiling: number, weather: number, sparsity: number, thickness: number, repetition: number): [number, number, number, number] {
    const cover = Math.max((0.15 + 0.85 * weather) * (1 - sparsity), 0);
    return [tiling / TILING / MAP_SPAN, cover, thickness * (1 + weather), Math.min(0.35 + 0.05 * repetition, 0.8)];
  }

  /** How wide the clouds of an atmosphere are: 1 with the default settings. Those with a volume are as much lower, or small ones would be columns. */
  static cloudSize(tiling: number): number {
    return Math.min(Math.max(TILING / Math.max(tiling, 1e-3), 0.15), 1.5);
  }

  /**
   * For the clouds of an atmosphere: where the wind has taken them (x and z, km)
   * and how far their shapes have changed (repeats of the map).
   * @param speed Of the wind (km/s).
   */
  static cloudDrift(time: number, speed: number, heading: number, seed: number): [number, number, number, number] {
    const angle = (heading * Math.PI) / 180, along = time * speed;
    return [seed * 7.31 - along * Math.cos(angle), seed * 3.77 - along * Math.sin(angle), seed * 0.37 + along * 0.012, seed * 0.61 - along * 0.007];
  }

  /** Layers of noise for a `cloudRepetition`. */
  static cloudOctaves(repetition: number): number {
    return Math.min(3 + Math.max(0, Math.round(repetition)), MAX_OCTAVES);
  }

  /** Where the moon's light comes from: from us when it is full (phase 0), from behind it when it is new (0.5). */
  static moonLight(direction: vec3, phase: number): vec3 {
    const angle = phase * Math.PI * 2;
    const right = vec3.normalize(vec3.create(), vec3.cross(vec3.create(), [0, 1, 0.0001], direction));
    const light = vec3.scale(vec3.create(), direction, Math.cos(angle));
    return vec3.normalize(light, vec3.scaleAndAdd(light, light, right, Math.sin(angle)));
  }
}
