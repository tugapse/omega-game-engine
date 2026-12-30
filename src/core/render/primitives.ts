import { GLPrimitiveType } from '../../enums/gl-primitive-type.enum';

/** What the indices of a draw make: points, lines or triangles. */
export class Primitives {
  /**
   * Whether they make triangles, separate or joined: only those have a surface, with normals, tangents and a shadow.
   * @param type What the indices make.
   */
  static areTriangles(type: GLPrimitiveType): boolean {
    return type === GLPrimitiveType.TRIANGLES || type === GLPrimitiveType.TRIANGLE_STRIP || type === GLPrimitiveType.TRIANGLE_FAN;
  }

  /**
   * How many points, lines or triangles some indices make.
   * @param type What the indices make.
   * @param indices How many indices there are.
   */
  static count(type: GLPrimitiveType, indices: number): number {
    switch (type) {
      case GLPrimitiveType.POINTS: return indices;
      case GLPrimitiveType.LINES: return indices / 2;
      case GLPrimitiveType.LINE_STRIP: return Math.max(0, indices - 1);
      case GLPrimitiveType.LINE_LOOP: return indices > 1 ? indices : 0;
      case GLPrimitiveType.TRIANGLES: return indices / 3;
      default: return Math.max(0, indices - 2);
    }
  }
}
