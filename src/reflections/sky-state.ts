// What the sky looks like, as numbers: the sky's cubemap is taken again only
// when they change.
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import { SkyboxShader } from '../shaders/skybox-shader';

/**
 * Values that change whenever the picture of the sky does.
 * Manages the state representation of the sky for change detection.
 */
export class SkyState {
  /**
   * The state of a sky.
   * @param sky Its renderer, or null when the scene has none to draw yet.
   * @param background The colour seen where there is no sky.
   * @returns An array representing the current state of the sky, or the background color if no sky is present.
   */
  static of(sky: RendererBehaviour | null, background: ArrayLike<number>): unknown[] {
    if (!sky) return [background[0], background[1], background[2]];
    const shader = sky.shader;
    // Someone's own sky: nothing tells when it changes, so it always may have.
    if (!(shader instanceof SkyboxShader)) return [sky, {}];
    const { material: m, sun, moon, clouds, stars } = shader;
    const state: unknown[] = [sky, m.mainTex?.glTexture, shader._shaderProgram, m.exponent, m.atmosphere, m.turbidity.value, m.airDensity.value, m.skyBrightness.value, m.altitude.value, shader.panoramaVersion, m.panoramaRotation.value, m.panoramaExposure.value];
    for (const c of [m.color, m.skyColor, m.horizonColor, m.groundColor, sun.sunColor, moon.moonColor, m.airColor, m.nightColor]) state.push(c.r, c.g, c.b);
    for (const group of [sun, moon, clouds, stars])
      for (const value of Object.values(group)) if (typeof value !== 'object') state.push(value);
    for (const v of [sun.sunDirection, moon.moonDirection]) state.push(v.x, v.y, v.z);
    const moves = clouds.useClouds || stars.useStars || (moon.useMoon && moon.moonEnableRotation);
    if (moves) state.push(sky.time);
    return state;
  }

  /**
   * Compares two sky states for equality.
   * @param a The first state array (can be null).
   * @param b The second state array.
   * @returns True if both states are identical, false otherwise.
   */
  static same(a: readonly unknown[] | null, b: readonly unknown[]): boolean {
    return !!a && a.length === b.length && a.every((v, i) => v === b[i]);
  }

  /**
   * Checks if the sky renderer is ready to be drawn.
   * @param sky The sky renderer to check.
   * @returns The RendererBehaviour if it is ready, or null otherwise.
   */
  static ready(sky: RendererBehaviour | undefined): RendererBehaviour | null {
    if (!sky?.shader?._shaderProgram || !sky.mesh?.meshData) return null;
    if (sky.shader instanceof SkyboxShader && !sky.shader.material?.mainTex?.isImageLoaded) return null;
    return sky;
  }
}