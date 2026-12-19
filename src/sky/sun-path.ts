// Where the sun and the moon are by the time of day. The sun goes around a
// tilted circle: up in the east at 6, highest at 12, down in the west at 18.
import { vec3 } from 'gl-matrix';

/** The places of the sky's lights. */
export class SunPath {
  /**
   * Towards the sun.
   * @param hour From 0 to 24.
   * @param noonHeight The sine of its height at noon.
   */
  static sun(hour: number, noonHeight: number): vec3 {
    const angle = (hour / 24 - 0.25) * Math.PI * 2, up = Math.sin(angle), tilt = Math.acos(noonHeight);
    return vec3.fromValues(Math.cos(angle), up * Math.cos(tilt), -up * Math.sin(tilt));
  }

  /**
   * Towards the moon: behind the sun by as much of the day as its phase says,
   * across from it when it is full and beside it when it is new.
   * @param phase 0 full, 0.5 new, 1 full again.
   */
  static moon(hour: number, noonHeight: number, phase: number): vec3 {
    return SunPath.sun(hour - 12 - phase * 24, noonHeight);
  }

  /** Where the light on the moon's disc comes from, as the shader takes it: mirrored, so that a full moon's is `moon` itself. */
  static moonLight(moon: vec3, sun: vec3): vec3 {
    return vec3.scaleAndAdd(vec3.create(), sun, moon, -2 * vec3.dot(sun, moon));
  }

  /** How much of the moon's disc is lit, from 0 to 1. */
  static moonLit(moon: vec3, sun: vec3): number {
    return (1 - vec3.dot(moon, sun)) / 2;
  }
}
