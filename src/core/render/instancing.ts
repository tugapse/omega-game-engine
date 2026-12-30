// Instances: many copies of one mesh in one draw. Each instance is 8 floats,
// two vec4 attributes read once per instance: a_instanceA = position (x, y, z)
// and a turn about y; a_instanceB = width scale (x and z), height scale (y),
// a tint (0.5 draws the colour as it is, 0 darker, 1 lighter) and a phase (for
// wind). Shaders compiled with INSTANCED read them (default.vert, shadow-caster.vert).
import { ProgramState } from './program-state';
import { vec3 } from 'gl-matrix';
import { Sphere } from './culling';
import type { GpuMesh } from './gpu-mesh';

/**
 * @constant {number} INSTANCE_FLOATS
 * The number of floats used to store data for a single instance.
 */
export const INSTANCE_FLOATS = 8;
/**
 * @constant {string[]} INSTANCE_ATTRIBUTES
 * An array listing the names of the instance attributes used in the shaders.
 */
export const INSTANCE_ATTRIBUTES = ['a_instanceA', 'a_instanceB'] as const;

/** How the numbers of an instance are laid out: vec4 attributes, one after the other. */
export interface InstanceLayout {
  floats: number;
  attributes: readonly string[];
}

/** Place, turn about y, two scales, tint and phase: plants, and `InstancedMeshRendererBehaviour`. */
export const COMPACT_INSTANCES: InstanceLayout = { floats: INSTANCE_FLOATS, attributes: INSTANCE_ATTRIBUTES };

/** The same and the colour of the ground under it: blades of grass (`GRASS_BLADES`). */
export const BLADE_INSTANCES: InstanceLayout = { floats: 12, attributes: [...INSTANCE_ATTRIBUTES, 'a_instanceC'] };

/**
 * Any turn, three scales and a colour, for shaders compiled with INSTANCED_FULL:
 * a_instanceA = position (and one to spare), a_instanceB = a quaternion,
 * a_instanceC = scale (and how much of its life went by, 0 to 1), a_instanceD = RGBA.
 */
export const FULL_INSTANCES: InstanceLayout = { floats: 16, attributes: ['a_instanceA', 'a_instanceB', 'a_instanceC', 'a_instanceD'] };

/** The instances a renderer draws. */
export interface InstanceSource {
  buffer: WebGLBuffer;
  count: number;
  /** `COMPACT_INSTANCES` when it is missing. */
  layout?: InstanceLayout;
  /** Instances of other meshes, drawn with the same material and layout. */
  others?: readonly InstanceBatch[];
}

/** Instances of a mesh that is not the renderer's own. */
export interface InstanceBatch {
  buffer: WebGLBuffer;
  count: number;
  mesh: GpuMesh;
  indexCount: number;
}

/** Instances of a mesh: their data and their attributes. */
export class Instancing {
  /**
   * Writes instance `i` into `out`.
   *
   * @param {Float32Array} out The buffer array to write instance data into.
   * @param {number} i The index of the instance being written.
   * @param {number} x The X position of the instance.
   * @param {number} y The Y position of the instance.
   * @param {number} z The Z position of the instance.
   * @param {number} [turn=0] The rotation around the Y-axis.
   * @param {number} [width=1] The width scale factor.
   * @param {number} [height=1] The height scale factor.
   * @param {number} [tint=0.5] The tint factor (0.5 is neutral).
   * @param {number} [phase=0] The phase value, typically for wind effects.
   * @returns {void}
   */
  static pack(
    out: Float32Array, i: number, x: number, y: number, z: number,
    turn = 0, width = 1, height = 1, tint = 0.5, phase = 0,
  ): void {
    const k = i * INSTANCE_FLOATS;
    out[k] = x; out[k + 1] = y; out[k + 2] = z; out[k + 3] = turn;
    out[k + 4] = width; out[k + 5] = height; out[k + 6] = tint; out[k + 7] = phase;
  }

  /**
   * The sphere around the first `count` instances of a mesh whose own sphere is
   * `mesh` (in the renderer's space), written to `out`. False with none.
   *
   * @param {Sphere} out The sphere object to store the calculated bounds in.
   * @param {Float32Array} data The buffer containing instance data.
   * @param {number} count The number of instances to include in the bounds calculation.
   * @param {Sphere} mesh The bounding sphere of the base mesh.
   * @returns {boolean} True if bounds were calculated (count > 0), false otherwise.
   */
  static bounds(out: Sphere, data: Float32Array, count: number, mesh: Sphere): boolean {
    if (count <= 0) return false;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, scale = 0;
    const reach = Math.hypot(mesh.center[0], mesh.center[1], mesh.center[2]) + mesh.radius;
    for (let i = 0; i < count; i++) {
      const k = i * INSTANCE_FLOATS;
      x0 = Math.min(x0, data[k]); x1 = Math.max(x1, data[k]);
      y0 = Math.min(y0, data[k + 1]); y1 = Math.max(y1, data[k + 1]);
      z0 = Math.min(z0, data[k + 2]); z1 = Math.max(z1, data[k + 2]);
      scale = Math.max(scale, Math.abs(data[k + 4]), Math.abs(data[k + 5]));
    }
    vec3.set(out.center, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    out.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + reach * scale;
    return true;
  }

  /**
   * Points a program's instance attributes at `buffer` (read once per instance); returns their locations.
   *
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   * @param {WebGLProgram} program The shader program to configure.
   * @param {WebGLBuffer} buffer The buffer containing instance data.
   * @param {InstanceLayout} layout How the data is laid out.
   * @returns {number[]} An array of attribute locations for the bound instance attributes.
   */
  static bind(gl: WebGL2RenderingContext, program: WebGLProgram, buffer: WebGLBuffer, layout: InstanceLayout = COMPACT_INSTANCES): number[] {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    return layout.attributes.map((name, n) => {
      const loc = ProgramState.of(gl, program).attribute(name);
      if (loc < 0) return loc;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, layout.floats * 4, n * 16);
      gl.vertexAttribDivisor(loc, 1);
      return loc;
    });
  }

  /**
   * Turns them off again, so later draws read those locations per vertex as before.
   *
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   * @param {number[]} locations An array of attribute locations returned by Instancing.bind.
   * @returns {void}
   */
  static unbind(gl: WebGL2RenderingContext, locations: number[]): void {
    for (const loc of locations) {
      if (loc < 0) continue;
      gl.vertexAttribDivisor(loc, 0);
      gl.disableVertexAttribArray(loc);
    }
  }
}

