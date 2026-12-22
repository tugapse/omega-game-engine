// Where the sun and the moon are by the time of day. The sun goes around a
// tilted circle: up in the east at 6, highest at 12, down in the west at 18.
import { vec3 } from 'gl-matrix';

/**
 * The places of the sky's lights.
 * Provides static methods to calculate the directional vectors for the sun and moon
 * based on the time of day and celestial parameters.
 */
export class SunPath {
  /**
   * Calculates the directional vector pointing towards the sun at a given time.
   *
   * @param hour From 0 to 24, representing the time of day.
   * @param noonHeight The sine of the sun's height at noon (used to determine the tilt).
   * @returns {vec3} The normalized vector pointing towards the sun.
   */
  static sun(hour: number, noonHeight: number): vec3 {
    const angle = (hour / 24 - 0.25) * Math.PI * 2, up = Math.sin(angle), tilt = Math.acos(noonHeight);
    return vec3.fromValues(Math.cos(angle), up * Math.cos(tilt), -up * Math.sin(tilt));
  }

  /**
   * Calculates the directional vector pointing towards the moon.
   * The moon's position is offset from the sun's position based on the moon's phase.
   *
   * @param hour From 0 to 24, representing the time of day.
   * @param noonHeight The sine of the sun's height at noon.
   * @param phase The moon's phase, where 0 is full, 0.5 is new, and 1 is full again.
   * @returns {vec3} The normalized vector pointing towards the moon.
   */
  static moon(hour: number, noonHeight: number, phase: number): vec3 {
    return SunPath.sun(hour - 12 - phase * 24, noonHeight);
  }

  /**
   * Calculates the light direction vector on the moon's disc as perceived by the shader.
   * This is mirrored such that a full moon's light direction is the moon's position vector itself.
   *
   * @param moon The directional vector pointing towards the moon.
   * @param sun The directional vector pointing towards the sun.
   * @returns {vec3} The calculated light direction vector for the moon.
   */
  static moonLight(moon: vec3, sun: vec3): vec3 {
    return vec3.scaleAndAdd(vec3.create(), sun, moon, -2 * vec3.dot(sun, moon));
  }

  /**
   * Determines the fraction of the moon's disc that is illuminated (lit).
   *
   * @param moon The directional vector pointing towards the moon.
   * @param sun The directional vector pointing towards the sun.
   * @returns {number} A value between 0 (fully dark) and 1 (fully lit).
   */
  static moonLit(moon: vec3, sun: vec3): number {
    return (1 - vec3.dot(moon, sun)) / 2;
  }
}