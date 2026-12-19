// The reflection probes of the view being drawn, and giving each mesh its own.
import { mat4, vec3 } from 'gl-matrix';
import type { Shader } from '../shaders/shader';
import { ReflectionProbe } from './reflection-probe';
import { REFLECTION_UNITS } from './reflection-units';

interface ActiveProbe {
  probe: ReflectionProbe;
  toBox: mat4;
  /** How far around the box it holds (in boxes). */
  margin: [number, number, number];
  volume: number;
}

/** The probes with photographs, the smallest first: where boxes overlap, the more particular one counts. */
export class ActiveProbes {
  private static list: ActiveProbe[] = [];

  /** Sets the probes meshes can use from now on. */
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

  /** Whether there are any. */
  static get any(): boolean {
    return ActiveProbes.list.length > 0;
  }

  /** The probe for something at a point, or null. */
  static at(point: vec3): ReflectionProbe | null {
    return ActiveProbes.find(point)?.probe ?? null;
  }

  /**
   * Gives a shader with the reflection functions the probe of the mesh it is about to draw.
   * @param shader In use.
   * @param point The middle of the mesh; null: none.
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

  private static find(point: vec3): ActiveProbe | null {
    return ActiveProbes.list.find(({ toBox, margin }) => ReflectionProbe.inBox(point, toBox, margin)) ?? null;
  }
}
