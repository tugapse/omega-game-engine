// The planes that stand in for a prop far away: upright ones crossed on its
// axis and a level one, each showing the photograph taken facing it. The
// photographs of a variant are a row of the atlas.
import { mat4, vec3 } from 'gl-matrix';
import { PackedMeshData, PROP_VERTEX_LAYOUT } from '../../core/packed-mesh';

/** Upright planes of an impostor, evenly turned about its axis. */
export const IMPOSTOR_SIDES = 3;

/** Photographs of a variant: the sides, then from above. */
export const IMPOSTOR_VIEWS = IMPOSTOR_SIDES + 1;

/** The part of a photograph left empty on each side, so its neighbours do not bleed in. */
const MARGIN = 0.04;

/** What the photographs of a prop have to hold, in its own units. */
export interface ImpostorFrame {
  /** The farthest from the axis. */
  radius: number;
  bottom: number;
  top: number;
  /** The height most of it is at (the level plane's). */
  middle: number;
}

/** Where a photograph is taken from, and its plane's axes. */
interface Side {
  right: vec3;
  up: vec3;
  /** Towards the camera. */
  facing: vec3;
}

/** The planes of impostors. */
export class ImpostorPlanes {
  /**
   * What the photographs of a mesh must hold.
   * @param mesh The mesh, its foot at the origin.
   * @returns {ImpostorFrame} The calculated frame data for the impostor.
   */
  static frame(mesh: PackedMeshData): ImpostorFrame {
    const v = mesh.packedVertices, step = mesh.layout.floats, p = mesh.layout.position;
    let radius = 0, bottom = Infinity, top = -Infinity, sum = 0, n = 0;
    for (let i = p; i < v.length; i += step) {
      const r = Math.hypot(v[i], v[i + 2]), y = v[i + 1];
      radius = Math.max(radius, r);
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
      sum += y * r;
      n += r;
    }
    return { radius, bottom, top, middle: n ? sum / n : 0 };
  }

  /**
   * Where a photograph is taken from.
   * @param view 0 to IMPOSTOR_SIDES - 1 for the sides, then from above.
   * @returns {Side} The directional vectors defining the view plane.
   */
  static side(view: number): Side {
    if (view === IMPOSTOR_SIDES) return { right: [1, 0, 0], up: [0, 0, -1], facing: [0, 1, 0] };
    const a = (view / IMPOSTOR_SIDES) * Math.PI, c = Math.cos(a), s = Math.sin(a);
    return { right: [c, 0, -s], up: [0, 1, 0], facing: [s, 0, c] };
  }

  /**
   * The matrix that takes a photograph (prop units to clip space).
   * @param f What it must hold.
   * @param view Which one.
   * @returns {mat4} The transformation matrix for the given view.
   */
  static matrix(f: ImpostorFrame, view: number): mat4 {
    const { right, up, facing } = ImpostorPlanes.side(view), { cy, w, h } = ImpostorPlanes.extent(f, view);
    const depth = f.radius + Math.abs(f.top) + Math.abs(f.bottom) + 1;
    const m = mat4.create();
    for (let i = 0; i < 3; i++) {
      m[i * 4] = right[i] / w;
      m[i * 4 + 1] = up[i] / h;
      m[i * 4 + 2] = -facing[i] / depth;
    }
    m[13] = -cy / h;
    return m;
  }

  /**
   * The planes of a variant, with the prop's vertex layout.
   * @param f What the photographs hold.
   * @param row The variant's row in the atlas.
   * @param rows How many rows it has.
   * @returns {PackedMeshData} The mesh representing the impostor planes for this variant row.
   */
  static mesh(f: ImpostorFrame, row: number, rows: number): PackedMeshData {
    const floats = PROP_VERTEX_LAYOUT.floats, vertices = new Float32Array(IMPOSTOR_VIEWS * 4 * floats), indices = new Uint16Array(IMPOSTOR_VIEWS * 6);
    for (let view = 0; view < IMPOSTOR_VIEWS; view++) {
      const { right, up, facing } = ImpostorPlanes.side(view), { cy, w, h } = ImpostorPlanes.extent(f, view);
      // Off the axis the sides are at the middle; the level plane at the height most of it is.
      const y = view === IMPOSTOR_SIDES ? f.middle : cy;
      for (let c = 0; c < 4; c++) {
        const u = c & 1, v = c >> 1, x = (u * 2 - 1) * w, z = (v * 2 - 1) * h;
        vertices.set([
          right[0] * x + up[0] * z, y + right[1] * x + up[1] * z, right[2] * x + up[2] * z,
          ...facing, (view + u) / IMPOSTOR_VIEWS, (row + v) / rows,
          0.5, 0, 0, 1, // as is, still, not occluded (that is in the photograph)
        ], (view * 4 + c) * floats);
      }
      const k = view * 4;
      indices.set([k, k + 1, k + 3, k, k + 3, k + 2], view * 6);
    }
    return PackedMeshData.fromInterleaved(vertices, indices);
  }

  /** Half the width and height of a photograph, and the height of its centre. */
  private static extent(f: ImpostorFrame, view: number): { cy: number; w: number; h: number } {
    const grow = 1 / (1 - 2 * MARGIN), w = Math.max(f.radius, 1e-3) * grow;
    if (view === IMPOSTOR_SIDES) return { cy: 0, w, h: w };
    return { cy: (f.top + f.bottom) / 2, w, h: Math.max((f.top - f.bottom) / 2, 1e-3) * grow };
  }
}