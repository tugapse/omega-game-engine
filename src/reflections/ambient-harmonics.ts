// The light a surface gets from all around it, by the way it faces, in nine
// colours (spherical harmonics of the second order): enough for something as
// soft as the sky's light, and cheap to add up in a shader.
import { mat3, vec3 } from 'gl-matrix';
import { CubeViews, FACE_COUNT } from './cube-views';

/** The nine colours, r g b 0 each, as `skyLightAt` (functions/light.frag) adds them up. */
export const AMBIENT_FLOATS = 9 * 4;

const PI = Math.PI;
/** Each term's share, with the cosine of the light's angle already in it. */
const SHARE = [
  1 / (4 * PI),
  2 / (4 * PI), 2 / (4 * PI), 2 / (4 * PI),
  15 / (16 * PI), 15 / (16 * PI), 5 / (64 * PI), 15 / (16 * PI), 15 / (64 * PI),
];

/**
 * Sums up cubemaps into ambient light.
 * @class
 */
export class AmbientHarmonics {
  /**
   * Calculates the nine spherical harmonic terms for a given direction vector.
   * @static
   * @param d The direction vector [x, y, z].
   * @returns An array containing the nine harmonic terms.
   */
  static terms(d: ArrayLike<number>): number[] {
    const [x, y, z] = [d[0], d[1], d[2]];
    return [1, y, z, x, x * y, y * z, 3 * z * z - 1, x * z, x * x - y * y];
  }

  /**
   * Calculates the ambient light coefficients from a set of cubemap faces.
   * @static
   * @param faces The six faces' texels (r g b a, linear), in the order they are read from the GPU.
   * @param size Side of a face (texels).
   * @returns A Float32Array containing the pre-calculated ambient light coefficients.
   */
  static of(faces: readonly ArrayLike<number>[], size: number): Float32Array {
    const out = new Float64Array(AMBIENT_FLOATS), d = vec3.create();
    let whole = 0;
    for (let face = 0; face < FACE_COUNT; face++) {
      const turn: mat3 = CubeViews.toWorld(face), texels = faces[face];
      for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
        const u = ((column + 0.5) / size) * 2 - 1, v = ((row + 0.5) / size) * 2 - 1;
        // Texels near the corners of the cube cover less of the sky.
        const covered = 4 / (size * size * Math.pow(1 + u * u + v * v, 1.5));
        whole += covered;
        vec3.normalize(d, vec3.transformMat3(d, vec3.set(d, u, v, -1), turn));
        const terms = AmbientHarmonics.terms(d), at = (row * size + column) * 4;
        for (let i = 0; i < terms.length; i++)
          for (let c = 0; c < 3; c++) out[i * 4 + c] += texels[at + c] * terms[i] * SHARE[i] * covered;
      }
    }
    // The texels' shares add up to the whole sphere.
    return Float32Array.from(out, (value) => (value * 4 * PI) / whole);
  }

  /**
   * Calculates the ambient light received by a surface facing a specific normal.
   * @static
   * @param light The pre-calculated ambient light coefficients (from AmbientHarmonics.of).
   * @param normal The surface normal vector.
   * @returns A tuple [r, g, b] representing the received ambient light color.
   */
  static at(light: ArrayLike<number>, normal: ArrayLike<number>): [number, number, number] {
    const terms = AmbientHarmonics.terms(normal);
    const sum = (c: number) => Math.max(0, terms.reduce((s, t, i) => s + t * light[i * 4 + c], 0));
    return [sum(0), sum(1), sum(2)];
  }
}