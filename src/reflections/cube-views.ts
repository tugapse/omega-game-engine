// The six views that fill a cubemap, in the order of its faces
// (+X -X +Y -Y +Z -Z), turned the way cubemaps are read.
import { mat3, mat4, vec3 } from 'gl-matrix';
import { CUBE_FACES } from '../core/render/shadows';

/** How many faces a cubemap has. */
export const FACE_COUNT = CUBE_FACES.length;

/** The cameras of a cubemap's faces. */
export class CubeViews {
  /**
   * The view matrix of a face.
   * @param face 0 to 5: +X -X +Y -Y +Z -Z.
   * @param eye Where the cubemap is taken from.
   * @returns {mat4} The view matrix for the specified face.
   */
  static view(face: number, eye: vec3 = [0, 0, 0]): mat4 {
    const { dir, up } = CUBE_FACES[face];
    return mat4.lookAt(mat4.create(), eye, vec3.add(vec3.create(), eye, dir), up);
  }

  /** Turns a direction of a face's view into the world's. */
  static toWorld(face: number): mat3 {
    const turn = mat3.fromMat4(mat3.create(), CubeViews.view(face));
    return mat3.transpose(turn, turn);
  }

  /** The projection every face uses: a quarter turn each way. */
  static projection(near = 0.1, far = 1000): mat4 {
    return mat4.perspective(mat4.create(), Math.PI / 2, 1, near, far);
  }
}