/** Arrays as Rapier's vectors. */
export class RapierValues {
  /**
   * Helper function to convert an array-like structure into a vec3 object.
   * @param a The array-like structure containing [x, y, z].
   * @returns An object representing a 3D vector {x, y, z}.
   */
  static vector(a: ArrayLike<number>) {
    return { x: a[0], y: a[1], z: a[2] };
  }

  /**
   * Helper function to convert an array-like structure into a quat object.
   * @param a The array-like structure containing [x, y, z, w].
   * @returns An object representing a quaternion {x, y, z, w}.
   */
  static rotation(a: ArrayLike<number>) {
    return { x: a[0], y: a[1], z: a[2], w: a[3] };
  }
}
