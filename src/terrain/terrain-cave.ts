// Caves under a terrain. A cave is a graph: nodes (a point and a radius) and
// edges (a tunnel between two nodes, a capsule from one radius to the other).
// The air it carves is the smooth union of those shapes; the rock is what is
// below the ground and outside the air. From that one shape come both the
// holes in the ground (the cells whose surface is in the air) and the cave's
// own mesh (the rock's surface around the air, by surface nets), made once per
// change and never per frame. No WebGL here, so it is tested in Node.
//
// Everything is in the terrain's own space, in metres.
import { TerrainGrid } from './terrain-data';

/** A point of a cave and how wide it is there. */
export interface CaveNode {
  x: number;
  y: number;
  z: number;
  /** Radius (m). */
  r: number;
  /**
   * What it is to an editor (the shape does not depend on it): a mouth, a bit
   * of tunnel, a chamber, or a point an editor put along a tunnel to bend it
   * (not shown as a node of its own).
   */
  kind?: CaveNodeKind | 'path';
}

/** What a cave node is to an editor: a mouth, a bit of tunnel or a chamber. */
export type CaveNodeKind = 'entrance' | 'tunnel' | 'chamber';

/** A cave: its nodes, and the tunnels between them as pairs of node indices. */
export interface TerrainCave {
  nodes: CaveNode[];
  edges: [number, number][];
  /**
   * How rough its walls are, 0 (smooth, drilled) to 1: bumps up to 0.3 of
   * its narrowest radius. Below the ground only, so its mouth stays exact.
   * 0 when absent.
   */
  rough?: number;
  /** The seed of its bumps. */
  seed?: number;
}

/** An axis-aligned box: min x, y, z, then max x, y, z. */
export type CaveBox = [number, number, number, number, number, number];

/** How far the shapes blend into each other, as a share of the smaller radius. */
export const CAVE_BLEND = 0.35;
/**
 * A tunnel's floor is flat this far below its axis, as a share of its radius
 * (1 a round bottom): something to walk on. Keep in step with terrain.frag.
 */
export const CAVE_FLOOR = 0.6;
/**
 * Tunnels are this much wider than they are tall (an arch on a flat floor,
 * not a pipe): heights across a tunnel count this many times. Keep in step
 * with terrain.frag.
 */
export const CAVE_SQUASH = 1.35;
/** The bumps of rough walls come in fully this far below the ground (m), from nothing at half a metre. */
const ROUGH_FADE: [number, number] = [0.5, 3];
/** The cave's mesh follows the ground this far below it, so the ground drawn over it hides it. */
export const CAVE_SURFACE_SINK = 0.04;

/**
 * A pit: a shaft `radius` wide from above the ground at (x, z) down to a bowl
 * `depth` metres below `ground` (the ground's height there). `top` is the
 * highest ground around it, so the shaft opens on every side of a slope.
 * @param x The X coordinate of the pit center.
 * @param z The Z coordinate of the pit center.
 * @param radius The radius of the pit shaft.
 * @param depth The depth of the pit bowl below the ground.
 * @param ground The ground height at (x, z).
 * @param top The highest ground surrounding the pit (defaults to ground).
 * @returns {TerrainCave} The generated pit cave structure.
 */
export function pitCave(x: number, z: number, radius: number, depth: number, ground: number, top = ground): TerrainCave {
  const r = Math.max(radius, 0.5);
  return {
    nodes: [
      { x, y: top + r, z, r },
      // Its flat floor depth below the ground.
      { x, y: ground - Math.max(depth, r * 0.5) + CAVE_FLOOR * r, z, r },
    ],
    edges: [[0, 1]],
  };
}

/**
 * Calculates the bounding box for a given cave.
 * @param cave The cave structure to bound.
 * @returns {CaveBox} The axis-aligned bounding box [minX, minY, minZ, maxX, maxY, maxZ].
 */
export function caveBounds(cave: TerrainCave): CaveBox {
  const b: CaveBox = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const pad = roughness(cave) + mouthRoughness(cave);
  for (const n of cave.nodes) {
    const r = n.r + pad;
    b[0] = Math.min(b[0], n.x - r); b[1] = Math.min(b[1], n.y - r); b[2] = Math.min(b[2], n.z - r);
    b[3] = Math.max(b[3], n.x + r); b[4] = Math.max(b[4], n.y + r); b[5] = Math.max(b[5], n.z + r);
  }
  return b;
}

/**
 * Checks if two cave bounding boxes overlap in the X and Z dimensions (ignoring Y/height).
 * @param a The first cave box.
 * @param b The second cave box.
 * @returns {boolean} True if the boxes overlap in XZ plane.
 */
export function boxesMeetXZ(a: CaveBox, b: CaveBox): boolean {
  return a[0] <= b[3] && b[0] <= a[3] && a[2] <= b[5] && b[2] <= a[5];
}

/**
 * Calculates the distance from a point (x, y, z) to a capsule segment defined by two cave nodes.
 * This distance is modified by squash and floor settings.
 * @param a The starting node of the capsule.
 * @param b The ending node of the capsule.
 * @param x The X coordinate of the point.
 * @param y The Y coordinate of the point.
 * @param z The Z coordinate of the point.
 * @returns {number} The modified distance.
 */
function capsule(a: CaveNode, b: CaveNode, x: number, y: number, z: number): number {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const px = x - a.x, py = y - a.y, pz = z - a.z;
  const len2 = dx * dx + dy * dy + dz * dz;
  const t = len2 > 0 ? Math.min(Math.max((px * dx + py * dy + pz * dz) / len2, 0), 1) : 0;
  const qx = px - dx * t, qy = (py - dy * t) * CAVE_SQUASH, qz = pz - dz * t;
  const r = a.r + (b.r - a.r) * t;
  return Math.max(Math.sqrt(qx * qx + qy * qy + qz * qz) - r, a.y + dy * t - CAVE_FLOOR * r - y);
}

/**
 * Smooth value noise in 3D, returns a value between -1 and 1.
 * @param x The X coordinate for noise sampling.
 * @param y The Y coordinate for noise sampling.
 * @param z The Z coordinate for noise sampling.
 * @param seed The seed used for pseudo-random number generation.
 * @returns {number} The noise value.
 */
function noise3(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (i: number, j: number, k: number) => {
    let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) + Math.imul(seed, 2246822519)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) & 0xffff) / 32767.5 - 1;
  };
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}

/**
 * Computes the smooth minimum of two distances, blending them based on a factor k.
 * @param a The first distance.
 * @param b The second distance.
 * @param k The blending factor.
 * @returns {number} The smoothed minimum distance.
 */
function smoothMin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/**
 * Signed distance to the cave's air. Negative values are inside the air.
 * This function incorporates roughness and mouth bumps based on depth.
 * @param cave The cave structure.
 * @param x The X coordinate.
 * @param y The Y coordinate.
 * @param z The Z coordinate.
 * @param depth The depth below the ground (default is 0).
 * @returns {number} The signed distance.
 */
export function caveDistance(cave: TerrainCave, x: number, y: number, z: number, depth = 0): number {
  let d = Infinity;
  const linked = new Uint8Array(cave.nodes.length);
  for (const [i, j] of cave.edges) {
    const a = cave.nodes[i], b = cave.nodes[j];
    if (!a || !b) continue;
    linked[i] = linked[j] = 1;
    d = smoothMin(d, capsule(a, b, x, y, z), Math.min(a.r, b.r) * CAVE_BLEND);
  }
  cave.nodes.forEach((n, k) => {
    if (linked[k]) return;
    d = smoothMin(d, capsule(n, n, x, y, z), n.r * CAVE_BLEND);
  });
  // The mouth's bumps: everywhere, the same in the ground's shader (terrain.frag), so mouths are not round.
  const mouth = mouthRoughness(cave);
  if (mouth > 0 && d < mouth + roughness(cave) + 0.5) d += mouthNoise(x, y, z, cave.seed ?? 1) * mouth;
  const amp = roughness(cave);
  if (amp > 0 && depth > ROUGH_FADE[0] && d < amp + 0.5) {
    const t = Math.min((depth - ROUGH_FADE[0]) / (ROUGH_FADE[1] - ROUGH_FADE[0]), 1);
    const fade = t * t * (3 - 2 * t);
    const seed = cave.seed ?? 1;
    const bumps = noise3(x / 2.6, y / 2.6, z / 2.6, seed) * 0.7 + noise3(x / 1.1, y / 1.1, z / 1.1, seed + 7) * 0.3;
    d += bumps * amp * fade;
  }
  return d;
}

/** The size of the mouth's bumps (m), and how far they move it at most, as a share of the narrowest radius. */
export const MOUTH_SCALE = 3.6;
/** How far a cave's mouth bumps move it at most, as a share of the narrowest radius: this much at the least roughness, up to MOUTH_SHARE[1] at 1. */
const MOUTH_SHARE: [number, number] = [0.3, 0.65];

/**
 * Generates the noise pattern for the cave's mouth bumps.
 * @param x The X coordinate.
 * @param y The Y coordinate.
 * @param z The Z coordinate.
 * @param seed The seed for noise generation.
 * @returns {number} The noise value (-1 to 1).
 */
function mouthNoise(x: number, y: number, z: number, seed: number): number {
  return noise3(x / MOUTH_SCALE, y / MOUTH_SCALE, z / MOUTH_SCALE, seed + 13) * 0.7
    + noise3(x / (MOUTH_SCALE * 0.4), y / (MOUTH_SCALE * 0.4), z / (MOUTH_SCALE * 0.4), seed + 29) * 0.3;
}

/**
 * Calculates the maximum displacement caused by mouth bumps for a cave.
 * @param cave The cave structure.
 * @returns {number} The maximum displacement distance.
 */
export function mouthRoughness(cave: TerrainCave): number {
  const rough = cave.rough ?? 0;
  if (rough <= 0 || !cave.nodes.length) return 0;
  let narrow = Infinity;
  for (const n of cave.nodes) narrow = Math.min(narrow, n.r);
  return (MOUTH_SHARE[0] + (MOUTH_SHARE[1] - MOUTH_SHARE[0]) * Math.min(rough, 1)) * narrow;
}

/**
 * Calculates the maximum displacement caused by rough walls below the ground for a cave.
 * @param cave The cave structure.
 * @returns {number} The maximum displacement distance.
 */
function roughness(cave: TerrainCave): number {
  const rough = cave.rough ?? 0;
  if (rough <= 0 || !cave.nodes.length) return 0;
  let narrow = Infinity;
  for (const n of cave.nodes) narrow = Math.min(narrow, n.r);
  return Math.min(rough, 1) * 0.3 * narrow;
}

/** The cave's mesh: positions and normals (3 per vertex), uvs (2 per vertex: metres below the ground, 0) and triangles. */
export interface CaveMesh {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

/**
 * Generates the mesh representing the rock surface surrounding a cave.
 * This includes the walls, floor, and roof, clipped by the terrain.
 * @param grid The terrain grid data.
 * @param cave The cave structure.
 * @param spacing The spacing between grid points for surface netting (default 0.5m).
 * @returns {CaveMesh} The generated mesh data.
 */
export function caveMesh(grid: TerrainGrid, cave: TerrainCave, spacing = 0.5): CaveMesh {
  const box = caveBounds(cave);
  const s = spacing;
  const pad = 2 * s;
  const x0 = box[0] - pad, y0 = box[1] - pad, z0 = box[2] - pad;
  const nx = Math.ceil((box[3] + pad - x0) / s) + 1;
  const nz = Math.ceil((box[5] + pad - z0) / s) + 1;
  const cell = grid.settings.size / grid.settings.resolution;

  // The ground over each column of the grid, once; nothing above it is rock.
  const ground = new Float32Array(nx * nz);
  let highest = -Infinity;
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) {
      const g = (grid.heightAt(x0 + i * s, z0 + k * s) ?? -Infinity) - CAVE_SURFACE_SINK;
      ground[k * nx + i] = g;
      highest = Math.max(highest, g);
    }
  }
  const ny = Math.max(Math.ceil((Math.min(box[4], highest) + pad - y0) / s) + 1, 2);
  // The rock: negative inside it (below the ground and outside the air).
  const field = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      const y = y0 + j * s;
      for (let i = 0; i < nx; i++) {
        const x = x0 + i * s, z = z0 + k * s;
        const g = ground[k * nx + i];
        field[at(i, j, k)] = Math.max(y - g, -caveDistance(cave, x, y, z, g + CAVE_SURFACE_SINK - y));
      }
    }
  }
  const rock = (x: number, y: number, z: number) => {
    const h = grid.heightAt(x, z) ?? -Infinity;
    return Math.max(y - h + CAVE_SURFACE_SINK, -caveDistance(cave, x, y, z, h - y));
  };
  /** Whether the ground (not the cave) makes the surface at a point. */
  const groundSide = (x: number, y: number, z: number) => {
    const h = grid.heightAt(x, z) ?? -Infinity;
    return y - h + CAVE_SURFACE_SINK > -caveDistance(cave, x, y, z, h - y);
  };
  const nearHole = (x: number, z: number) => {
    for (const [dx, dz] of [[0, 0], [cell, 0], [-cell, 0], [0, cell], [0, -cell], [cell, cell], [-cell, -cell], [cell, -cell], [-cell, cell]]) {
      if (grid.holeAt(x + dx, z + dz)) return true;
    }
    return false;
  };

  // One vertex in every cube the surface crosses: the mean of its crossings.
  const cubeVertex = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cubeAt = (i: number, j: number, k: number) => (k * (ny - 1) + j) * (nx - 1) + i;
  const pos: number[] = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const cubeEdges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = field[at(i + corners[c][0], j + corners[c][1], k + corners[c][2])];
          if (v[c] < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        let sx = 0, sy = 0, sz = 0, count = 0;
        for (const [a, b] of cubeEdges) {
          if ((v[a] < 0) === (v[b] < 0)) continue;
          const t = v[a] / (v[a] - v[b]);
          sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
          sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
          sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
          count++;
        }
        cubeVertex[cubeAt(i, j, k)] = pos.length / 3;
        pos.push(x0 + (i + sx / count) * s, y0 + (j + sy / count) * s, z0 + (k + sz / count) * s);
      }
    }
  }

  // A quad across every grid edge the surface crosses, joining the four cubes around it.
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const f0 = field[at(i, j, k)];
        for (let axis = 0; axis < 3; axis++) {
          const i1 = i + (axis === 0 ? 1 : 0), j1 = j + (axis === 1 ? 1 : 0), k1 = k + (axis === 2 ? 1 : 0);
          if (i1 >= nx || j1 >= ny || k1 >= nz) continue;
          const f1 = field[at(i1, j1, k1)];
          if ((f0 < 0) === (f1 < 0)) continue;
          // Where it crosses, and whether that piece is to be kept.
          const t = f0 / (f0 - f1);
          const px = x0 + (i + (i1 - i) * t) * s, py = y0 + (j + (j1 - j) * t) * s, pz = z0 + (k + (k1 - k) * t) * s;
          if (groundSide(px, py, pz) && !nearHole(px, pz)) continue;
          // The four cubes sharing this edge, round it.
          let a: number, b: number, c: number, d: number;
          if (axis === 0) {
            a = cubeVertex[cubeAt(i, j - 1, k - 1)]; b = cubeVertex[cubeAt(i, j, k - 1)];
            c = cubeVertex[cubeAt(i, j, k)]; d = cubeVertex[cubeAt(i, j - 1, k)];
          } else if (axis === 1) {
            a = cubeVertex[cubeAt(i - 1, j, k - 1)]; b = cubeVertex[cubeAt(i - 1, j, k)];
            c = cubeVertex[cubeAt(i, j, k)]; d = cubeVertex[cubeAt(i, j, k - 1)];
          } else {
            a = cubeVertex[cubeAt(i - 1, j - 1, k)]; b = cubeVertex[cubeAt(i, j - 1, k)];
            c = cubeVertex[cubeAt(i, j, k)]; d = cubeVertex[cubeAt(i - 1, j, k)];
          }
          quad(a, b, c, d, f0 < 0);
        }
      }
    }
  }

  // Keep only the vertices used, with normals from the rock's slope (out into the air).
  const remap = new Int32Array(pos.length / 3).fill(-1);
  let used = 0;
  for (const i of idx) if (remap[i] < 0) remap[i] = used++;
  const positions = new Float32Array(used * 3), normals = new Float32Array(used * 3), uvs = new Float32Array(used * 2);
  const e = s * 0.5;
  for (let old = 0; old < remap.length; old++) {
    const n = remap[old];
    if (n < 0) continue;
    const x = pos[old * 3], y = pos[old * 3 + 1], z = pos[old * 3 + 2];
    positions.set([x, y, z], n * 3);
    let gx = rock(x + e, y, z) - rock(x - e, y, z);
    let gy = rock(x, y + e, z) - rock(x, y - e, z);
    let gz = rock(x, y, z + e) - rock(x, y, z - e);
    const len = Math.hypot(gx, gy, gz) || 1;
    gx /= len; gy /= len; gz /= len;
    normals.set([gx, gy, gz], n * 3);
    uvs[n * 2] = Math.max((grid.heightAt(x, z) ?? y) - y, 0);
  }
  const indices = new Uint32Array(idx.length);
  for (let t = 0; t < idx.length; t += 3) {
    let a = remap[idx[t]], b = remap[idx[t + 1]], c = remap[idx[t + 2]];
    // Wound to face the air, whatever the axis the quad came from.
    const ux = positions[b * 3] - positions[a * 3], uy = positions[b * 3 + 1] - positions[a * 3 + 1], uz = positions[b * 3 + 2] - positions[a * 3 + 2];
    const wx = positions[c * 3] - positions[a * 3], wy = positions[c * 3 + 1] - positions[a * 3 + 1], wz = positions[c * 3 + 2] - positions[a * 3 + 2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
    const nxs = normals[a * 3] + normals[b * 3] + normals[c * 3];
    const nys = normals[a * 3 + 1] + normals[b * 3 + 1] + normals[c * 3 + 1];
    const nzs = normals[a * 3 + 2] + normals[b * 3 + 2] + normals[c * 3 + 2];
    if (cx * nxs + cy * nys + cz * nzs < 0) { const tmp = b; b = c; c = tmp; }
    indices[t] = a; indices[t + 1] = b; indices[t + 2] = c;
  }
  return { positions, normals, uvs, indices };
}

/**
 * Determines the holes a set of caves makes in a specific terrain chunk.
 * @param grid The terrain grid.
 * @param cx The chunk X index.
 * @param cz The chunk Z index.
 * @param caves An array of caves to check against.
 * @returns {Uint8Array | null} A mask indicating hole types (1=fully in air, 2=partially in air), or null if no caves overlap.
 */
export function caveHoles(grid: TerrainGrid, cx: number, cz: number, caves: TerrainCave[]): Uint8Array | null {
  const c = grid.get(cx, cz);
  if (!c) return null;
  const n = c.resolution, s = c.spacing, size = c.size;
  const chunkBox: CaveBox = [c.originX, -Infinity, c.originZ, c.originX + size, Infinity, c.originZ + size];
  const near = caves.filter((cave) => boxesMeetXZ(caveBounds(cave), chunkBox));
  if (!near.length) return null;
  const inAir = (x: number, y: number, z: number) => near.some((cave) => caveDistance(cave, x, y, z) < 0);
  // Which vertices' ground is in the air (row by row), over the caves' boxes only.
  const w = n + 1;
  const air = new Uint8Array(w * w);
  const boxes = near.map(caveBounds);
  let i0 = n, i1 = 0, j0 = n, j1 = 0;
  for (const box of boxes) {
    i0 = Math.min(i0, Math.max(0, Math.floor((box[0] - c.originX) / s)));
    i1 = Math.max(i1, Math.min(n, Math.ceil((box[3] - c.originX) / s)));
    j0 = Math.min(j0, Math.max(0, Math.floor((box[2] - c.originZ) / s)));
    j1 = Math.max(j1, Math.min(n, Math.ceil((box[5] - c.originZ) / s)));
  }
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) air[j * w + i] = inAir(c.originX + i * s, c.vertex(i, j), c.originZ + j * s) ? 1 : 0;
  }
  let mask: Uint8Array | null = null;
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const corners = air[j * w + i] + air[j * w + i + 1] + air[(j + 1) * w + i] + air[(j + 1) * w + i + 1];
      const u = (i + 0.5) * s, v = (j + 0.5) * s;
      const centre = inAir(c.originX + u, c.heightAtLocal(u, v), c.originZ + v) ? 1 : 0;
      if (!corners && !centre) continue;
      mask ??= new Uint8Array(n * n);
      mask[j * n + i] = corners === 4 && centre ? 1 : 2;
    }
  }
  return mask;
}

/** The most cave shapes the ground's shader cuts out of one chunk. */
export const MAX_CAVE_SHAPES = 16;

/**
 * Provides data necessary for the ground shader to cut out cave air from hole edges.
 * @param caves An array of caves.
 * @param box The bounding box of the area of interest.
 * @param max The maximum number of shapes to return (default MAX_CAVE_SHAPES).
 * @returns {{ a: Float32Array; b: Float32Array; group: Float32Array; noise: Float32Array; count: number }} An object containing arrays of node data, group IDs, and noise parameters.
 */
export function caveShapes(caves: TerrainCave[], box: CaveBox, max = MAX_CAVE_SHAPES): { a: Float32Array; b: Float32Array; group: Float32Array; noise: Float32Array; count: number } {
  const a = new Float32Array(max * 4), b = new Float32Array(max * 4), group = new Float32Array(max), noise = new Float32Array(max * 2);
  let count = 0;
  let mouth = [0, 0];
  const put = (p: CaveNode, q: CaveNode, g: number) => {
    if (count >= max) return;
    a.set([p.x, p.y, p.z, p.r], count * 4);
    b.set([q.x, q.y, q.z, q.r], count * 4);
    noise.set(mouth, count * 2);
    group[count++] = g;
  };
  caves.forEach((cave, g) => {
    if (!boxesMeetXZ(caveBounds(cave), box)) return;
    mouth = [mouthRoughness(cave), cave.seed ?? 1];
    const linked = new Uint8Array(cave.nodes.length);
    for (const [i, j] of cave.edges) {
      if (!cave.nodes[i] || !cave.nodes[j]) continue;
      linked[i] = linked[j] = 1;
      put(cave.nodes[i], cave.nodes[j], g);
    }
    cave.nodes.forEach((nd, k) => { if (!linked[k]) put(nd, nd, g); });
  });
  return { a, b, group, noise, count };
}

/**
 * Generates a checksum based on the terrain height within a given bounding box.
 * This value changes when the underlying terrain changes, signaling that the cave mesh needs recalculation.
 * @param grid The terrain grid.
 * @param box The bounding box to check.
 * @returns {number} The calculated checksum value.
 */
export function groundChecksum(grid: TerrainGrid, box: CaveBox): number {
  const s = grid.settings.size / grid.settings.resolution;
  let sum = 0, k = 1;
  for (let z = Math.floor(box[2] / s) * s; z <= box[5] + s; z += s) {
    for (let x = Math.floor(box[0] / s) * s; x <= box[3] + s; x += s) {
      const h = grid.heightAt(x, z);
      sum += (h ?? 0) * (1 + (k++ % 97) * 0.013);
    }
  }
  return sum;
}