// A procedural rock: an icosphere pushed out by noise (lumps and chips),
// squashed and flattened at the bottom so it sits on the ground. In rock
// units: about 1 across x and z (width 1 is a metre-wide rock) and 1 tall,
// its bottom at y = 0. Pure: no WebGL, so it is tested.
import { vec2, vec3 } from 'gl-matrix';
import { MeshData } from '../core/mesh';
import { noise3D } from './terrain-rules';

export interface RockShape {
  seed: number;
  /** Icosphere subdivisions: 1 (80 triangles, pebbles) or 2 (320, boulders). */
  detail: number;
  /** How much the big lumps push out (0 to 0.5). */
  lumps: number;
  /** How much the small chips push out (0 to 0.3). */
  chips: number;
  /** Where the bottom is cut flat, from the middle down (0 to 1: 0 cuts half off, 1 none). */
  flatBottom: number;
  /** Faceted (true: hard edges, rough rock) or smooth (river stones). */
  faceted: boolean;
}

export const DEFAULT_ROCK: RockShape = { seed: 1, detail: 1, lumps: 0.28, chips: 0.1, flatBottom: 0.45, faceted: false };

/** The corners and faces of an icosphere of radius 1. */
export function icosphere(detail: number): { points: vec3[]; faces: [number, number, number][] } {
  const t = (1 + Math.sqrt(5)) / 2;
  const points: vec3[] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((p) => vec3.normalize(vec3.create(), p as vec3));
  let faces: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  for (let d = 0; d < Math.max(0, Math.min(detail, 4)); d++) {
    const cache = new Map<string, number>();
    const mid = (a: number, b: number) => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      let i = cache.get(key);
      if (i === undefined) {
        i = points.length;
        points.push(vec3.normalize(vec3.create(), vec3.add(vec3.create(), points[a], points[b])));
        cache.set(key, i);
      }
      return i;
    };
    const next: [number, number, number][] = [];
    for (const [a, b, c] of faces) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    faces = next;
  }
  return { points, faces };
}

/** A rock's mesh: see the top of the file. */
export function rockMesh(shape: Partial<RockShape> = {}): MeshData {
  const s = { ...DEFAULT_ROCK, ...shape };
  const { points, faces } = icosphere(s.detail);
  const o = (s.seed * 7.31) % 100;
  // Pushed out along the sphere's normal by two noises (noise3D is 0 to 1).
  const moved = points.map((p) => {
    const lump = noise3D(p[0] * 1.6 + o, p[1] * 1.6 - o, p[2] * 1.6 + o * 0.5) - 0.5;
    const chip = noise3D(p[0] * 4.3 - o, p[1] * 4.3 + o, p[2] * 4.3) - 0.5;
    const r = 1 + lump * 2 * s.lumps + chip * 2 * s.chips;
    return vec3.fromValues(p[0] * r, p[1] * r, p[2] * r);
  });
  // The bottom cut flat, then into rock units: bottom at 0, about 1 across and 1 tall.
  const cut = -(Math.min(Math.max(s.flatBottom, 0), 1));
  let minY = Infinity, maxY = -Infinity, across = 0;
  for (const p of moved) {
    if (p[1] < cut) p[1] = cut;
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
    across = Math.max(across, Math.hypot(p[0], p[2]));
  }
  const h = Math.max(maxY - minY, 1e-6), w = Math.max(across * 2, 1e-6);
  for (const p of moved) vec3.set(p, p[0] / w, (p[1] - minY) / h, p[2] / w);

  const v: vec3[] = [], n: vec3[] = [], uv: vec2[] = [], idx: number[] = [];
  const faceNormal = (a: vec3, b: vec3, c: vec3) => {
    const e1 = vec3.subtract(vec3.create(), b, a), e2 = vec3.subtract(vec3.create(), c, a);
    return vec3.normalize(vec3.create(), vec3.cross(vec3.create(), e1, e2));
  };
  if (s.faceted) {
    // Each face its own corners and normal: hard edges.
    for (const [a, b, c] of faces) {
      const fn = faceNormal(moved[a], moved[b], moved[c]);
      const base = v.length;
      v.push(vec3.clone(moved[a]), vec3.clone(moved[b]), vec3.clone(moved[c]));
      n.push(vec3.clone(fn), vec3.clone(fn), vec3.clone(fn));
      uv.push([0, 0], [0, 0], [0, 0]);
      idx.push(base, base + 1, base + 2);
    }
  } else {
    // Shared corners, each normal the mean of its faces'.
    const sums = moved.map(() => vec3.create());
    for (const [a, b, c] of faces) {
      const fn = faceNormal(moved[a], moved[b], moved[c]);
      vec3.add(sums[a], sums[a], fn); vec3.add(sums[b], sums[b], fn); vec3.add(sums[c], sums[c], fn);
      idx.push(a, b, c);
    }
    moved.forEach((p, i) => { v.push(p); n.push(vec3.normalize(vec3.create(), sums[i])); uv.push([0, 0]); });
  }
  const m = new MeshData(v, n, uv, idx);
  m.providedNormals = true;
  return m;
}

/** A few rock meshes from one shape, each its own seed. */
export function rockVariants(count: number, shape: Partial<RockShape> = {}): MeshData[] {
  const base = shape.seed ?? DEFAULT_ROCK.seed;
  return Array.from({ length: Math.max(1, count) }, (_, k) => rockMesh({ ...shape, seed: base + k * 13 }));
}
