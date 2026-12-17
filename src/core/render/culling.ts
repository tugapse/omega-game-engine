import { mat4, vec3 } from "gl-matrix";
import { MeshData } from "../mesh";

/** A bounding sphere in world (or local) space. */
export interface Sphere {
  center: vec3;
  radius: number;
}

/** Bounding spheres and the frustum, to leave out what the camera does not see. */
export class Culling {
  /**
   * Creates a new, uninitialized bounding sphere.
   * @returns {Sphere} A new Sphere object with a zero radius.
   */
  static sphere(): Sphere {
    return { center: vec3.create(), radius: 0 };
  }

  /**
   * Calculates the six planes (left, right, bottom, top, near, far) defining the
   * view frustum from a view-projection matrix.
   *
   * The planes are stored such that the normal points *inside* the frustum volume.
   * This function works correctly for both perspective and orthographic matrices.
   *
   * @param {mat4} m The view-projection matrix.
   * @param {Float32Array} [out=new Float32Array(24)] The array to store the 6 planes (6 * 4 floats).
   * @returns {Float32Array} The array containing the plane coefficients (a, b, c, d) for all six planes.
   */
  static frustumPlanes(m: mat4, out = new Float32Array(24)): Float32Array {
    // gl-matrix is column-major: row r of the matrix is m[r], m[4 + r], m[8 + r], m[12 + r].
    const row = (r: number, k: number) => m[k * 4 + r];
    for (let p = 0; p < 6; p++) {
      const r = p >> 1;
      const sign = p & 1 ? -1 : 1;
      let a = row(3, 0) + sign * row(r, 0);
      let b = row(3, 1) + sign * row(r, 1);
      let c = row(3, 2) + sign * row(r, 2);
      let d = row(3, 3) + sign * row(r, 3);
      const len = Math.hypot(a, b, c) || 1;
      out[p * 4] = a / len;
      out[p * 4 + 1] = b / len;
      out[p * 4 + 2] = c / len;
      out[p * 4 + 3] = d / len;
    }
    return out;
  }

  /**
   * Checks if a sphere is entirely contained within the viewing frustum defined by the planes.
   *
   * @param {Float32Array} planes The array of 6 frustum planes (24 floats).
   * @param {vec3} center The center coordinates of the sphere.
   * @param {number} radius The radius of the sphere.
   * @returns {boolean} True if the sphere is inside or intersecting the frustum, false if wholly outside.
   */
  static sphereInFrustum(planes: Float32Array, center: vec3, radius: number): boolean {
    for (let p = 0; p < 24; p += 4) {
      if (planes[p] * center[0] + planes[p + 1] * center[1] + planes[p + 2] * center[2] + planes[p + 3] < -radius) return false;
    }
    return true;
  }

  /**
   * Computes the axis-aligned bounding sphere for a mesh based on its vertices in local space.
   * This calculation is cached using the vertex array reference to avoid redundant computation.
   *
   * @param {MeshData | undefined} meshData The data containing the mesh vertices.
   * @returns {Sphere | null} The calculated bounding sphere, or null if the mesh has no vertices.
   */
  static localSphere(meshData: MeshData | undefined): Sphere | null {
    // Packed meshes (packed-mesh.ts) keep theirs.
    const packed = (meshData as { localSphere?: Sphere } | undefined)?.localSphere;
    if (packed) return packed.radius > 0 ? packed : null;
    const vertices = meshData?.vertices;
    if (!vertices?.length) return null;
    const cached = localSpheres.get(vertices);
    if (cached) return cached;
    const min = vec3.fromValues(Infinity, Infinity, Infinity);
    const max = vec3.fromValues(-Infinity, -Infinity, -Infinity);
    for (const v of vertices) {
      vec3.min(min, min, v);
      vec3.max(max, max, v);
    }
    const center = vec3.lerp(vec3.create(), min, max, 0.5);
    let r2 = 0;
    for (const v of vertices) r2 = Math.max(r2, vec3.squaredDistance(center, v));
    const sphere = { center, radius: Math.sqrt(r2) };
    localSpheres.set(vertices, sphere);
    return sphere;
  }

  /**
   * Calculates the maximum scale factor of a transformation matrix along its axes.
   * This is used to correctly scale a local radius into world space.
   *
   * @param {mat4} m The transformation matrix.
   * @returns {number} The maximum scale factor.
   */
  static maxScale(m: mat4): number {
    return Math.sqrt(Math.max(
      m[0] * m[0] + m[1] * m[1] + m[2] * m[2],
      m[4] * m[4] + m[5] * m[5] + m[6] * m[6],
      m[8] * m[8] + m[9] * m[9] + m[10] * m[10],
    ));
  }

  /**
   * Transforms a local bounding sphere into world space using a given transformation matrix.
   * The center is transformed by the matrix, and the radius is scaled by the matrix's maximum scale.
   *
   * @param {Sphere} out The sphere object to store the resulting world-space sphere (will be modified).
   * @param {Sphere} local The sphere defined in local space.
   * @param {mat4} m The transformation matrix.
   * @returns {Sphere} The resulting sphere in world space.
   */
  static transformSphere(out: Sphere, local: Sphere, m: mat4): Sphere {
    vec3.transformMat4(out.center, local.center, m);
    out.radius = local.radius * Culling.maxScale(m);
    return out;
  }
}

const localSpheres = new WeakMap<vec3[], Sphere>();

