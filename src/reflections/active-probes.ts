// The reflection probes of the view being drawn, and giving each mesh its own.
import { mat4, vec3 } from 'gl-matrix';
import type { Shader } from '../shaders/shader';
import { ReflectionProbe } from './reflection-probe';
import { REFLECTION_UNITS } from './reflection-units';

/**
 * @interface ActiveProbe
 * @description Defines the necessary data structure for a reflection probe actively influencing a mesh.
 */
interface ActiveProbe {
  /** The reflection probe instance. */
  probe: ReflectionProbe;
  /** The transformation matrix mapping the probe's world space to its bounding box. */
  toBox: mat4;
  /** How far around the box it holds (in boxes). */
  margin: [number, number, number];
  /** The volume of the probe's bounding box. */
  volume: number;
}

/**
 * @class ActiveProbes
 * @description Manages and provides access to the set of active reflection probes for the current rendering view.
 * Probes are sorted by volume, ensuring that when overlaps occur, the most specific (smallest volume) probe is prioritized.
 */
export class ActiveProbes {
  private static list: ActiveProbe[] = [];

  /**
   * Sets the probes meshes can use from now on.
   * It filters, calculates necessary parameters (like bounding box and margin), and sorts the list.
   * @param probes An array of ReflectionProbe instances to be considered active.
   */
  static use(probes: readonly ReflectionProbe[]): void {
    ActiveProbes.list = [];
    for (const probe of probes) {
      const toBox = probe.cube ? probe.worldToBox(mat4.create()) : null;
      if (!toBox) continue;
      const size = probe.size(vec3.create()), blend = probe.blend.value;
      ActiveProbes.list.push({ probe, toBox, margin: [blend / size[0], blend / size[1], blend / size[2]], volume: size[0] * size[1] * size[2] });
    }
    ActiveProbes.list.sort((a, b) => a.volume - b.volume);
  }

  /**
   * @returns {boolean} True if there are any active probes registered.
   */
  static get any(): boolean {
    return ActiveProbes.list.length > 0;
  }

  /**
   * Finds the appropriate reflection probe for a given world point.
   * @param point The world coordinates to check.
   * @returns {ReflectionProbe | null} The probe found at the point, or null if none is active there.
   */
  static at(point: vec3): ReflectionProbe | null {
    return ActiveProbes.find(point)?.probe ?? null;
  }

  /**
   * Gives a shader with the reflection functions the probe of the mesh it is about to draw.
   * @param gl The WebGL2RenderingContext.
   * @param shader The shader program currently in use.
   * @param point The middle of the mesh; null if the mesh does not require probe data.
   */
  static bind(gl: WebGL2RenderingContext, shader: Shader, point: vec3 | null): void {
    if (!shader.programState.uniform('u_probeOn')) return;
    const active = point ? ActiveProbes.find(point) : null;
    shader.setInt('u_probeOn', active ? 1 : 0);
    if (!active) return;
    const { probe, toBox, margin } = active;
    shader.setMat4('u_probeBox', toBox);
    shader.setVec3('u_probeEye', probe.eye);
    shader.setVec3('u_probeBlend', margin);
    shader.setVec2('u_probeLevel', [probe.intensity.value, probe.ambient.value]);
    gl.activeTexture(gl.TEXTURE0 + REFLECTION_UNITS.probe);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, probe.cube!.texture);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Internal helper function to find the active probe containing a specific point.
   * @param point The world coordinates to check against the probe bounding boxes.
   * @returns {ActiveProbe | null} The matching active probe, or null.
   */
  private static find(point: vec3): ActiveProbe | null {
    return ActiveProbes.list.find(({ toBox, margin }) => ReflectionProbe.inBox(point, toBox, margin)) ?? null;
  }
}