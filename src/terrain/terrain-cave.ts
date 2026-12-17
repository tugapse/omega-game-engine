// Caves under a terrain. A cave is a graph: nodes (a point and a radius) and
// edges (a tunnel between two nodes, a capsule from one radius to the other).
// The air it carves is the smooth union of those shapes; the rock is what is
// below the ground and outside the air. From that one shape come both the
// holes in the ground (the cells whose surface is in the air) and the cave's
// own mesh (the rock's surface around the air, by surface nets), made once per
// change and never per frame. No WebGL here, so it is tested in Node.
//
// Everything is in the terrain's own space, in metres.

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

/** A cave's shape: how far a point is from its walls. */
export class CaveShape {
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
  static pit(x: number, z: number, radius: number, depth: number, ground: number, top = ground): TerrainCave {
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
  static bounds(cave: TerrainCave): CaveBox {
    const b: CaveBox = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const pad = CaveShape.roughness(cave) + CaveShape.mouthRoughness(cave);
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
  static boxesMeet(a: CaveBox, b: CaveBox): boolean {
    return a[0] <= b[3] && b[0] <= a[3] && a[2] <= b[5] && b[2] <= a[5];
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
  static distance(cave: TerrainCave, x: number, y: number, z: number, depth = 0): number {
    let d = Infinity;
    const linked = new Uint8Array(cave.nodes.length);
    for (const [i, j] of cave.edges) {
      const a = cave.nodes[i], b = cave.nodes[j];
      if (!a || !b) continue;
      linked[i] = linked[j] = 1;
      d = CaveShape.smoothMin(d, CaveShape.capsule(a, b, x, y, z), Math.min(a.r, b.r) * CAVE_BLEND);
    }
    cave.nodes.forEach((n, k) => {
      if (linked[k]) return;
      d = CaveShape.smoothMin(d, CaveShape.capsule(n, n, x, y, z), n.r * CAVE_BLEND);
    });
    // The mouth's bumps: everywhere, the same in the ground's shader (terrain.frag), so mouths are not round.
    const mouth = CaveShape.mouthRoughness(cave);
    if (mouth > 0 && d < mouth + CaveShape.roughness(cave) + 0.5) d += CaveShape.mouthNoise(x, y, z, cave.seed ?? 1) * mouth;
    const amp = CaveShape.roughness(cave);
    if (amp > 0 && depth > ROUGH_FADE[0] && d < amp + 0.5) {
      const t = Math.min((depth - ROUGH_FADE[0]) / (ROUGH_FADE[1] - ROUGH_FADE[0]), 1);
      const fade = t * t * (3 - 2 * t);
      const seed = cave.seed ?? 1;
      const bumps = CaveShape.noise(x / 2.6, y / 2.6, z / 2.6, seed) * 0.7 + CaveShape.noise(x / 1.1, y / 1.1, z / 1.1, seed + 7) * 0.3;
      d += bumps * amp * fade;
    }
    return d;
  }

  /**
   * Calculates the maximum displacement caused by mouth bumps for a cave.
   * @param cave The cave structure.
   * @returns {number} The maximum displacement distance.
   */
  static mouthRoughness(cave: TerrainCave): number {
    const rough = cave.rough ?? 0;
    if (rough <= 0 || !cave.nodes.length) return 0;
    let narrow = Infinity;
    for (const n of cave.nodes) narrow = Math.min(narrow, n.r);
    return (MOUTH_SHARE[0] + (MOUTH_SHARE[1] - MOUTH_SHARE[0]) * Math.min(rough, 1)) * narrow;
  }

  /**
   * Provides data necessary for the ground shader to cut out cave air from hole edges.
   * @param caves An array of caves.
   * @param box The bounding box of the area of interest.
   * @param max The maximum number of shapes to return (default MAX_CAVE_SHAPES).
   * @returns {{ a: Float32Array; b: Float32Array; group: Float32Array; noise: Float32Array; count: number }} An object containing arrays of node data, group IDs, and noise parameters.
   */
  static pack(caves: TerrainCave[], box: CaveBox, max = MAX_CAVE_SHAPES): { a: Float32Array; b: Float32Array; group: Float32Array; noise: Float32Array; count: number } {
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
      if (!CaveShape.boxesMeet(CaveShape.bounds(cave), box)) return;
      mouth = [CaveShape.mouthRoughness(cave), cave.seed ?? 1];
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
   * Calculates the distance from a point (x, y, z) to a capsule segment defined by two cave nodes.
   * This distance is modified by squash and floor settings.
   * @param a The starting node of the capsule.
   * @param b The ending node of the capsule.
   * @param x The X coordinate of the point.
   * @param y The Y coordinate of the point.
   * @param z The Z coordinate of the point.
   * @returns {number} The modified distance.
   */
  private static capsule(a: CaveNode, b: CaveNode, x: number, y: number, z: number): number {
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
  private static noise(x: number, y: number, z: number, seed: number): number {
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
  private static smoothMin(a: number, b: number, k: number): number {
    if (k <= 0) return Math.min(a, b);
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  }

  /**
   * Generates the noise pattern for the cave's mouth bumps.
   * @param x The X coordinate.
   * @param y The Y coordinate.
   * @param z The Z coordinate.
   * @param seed The seed for noise generation.
   * @returns {number} The noise value (-1 to 1).
   */
  private static mouthNoise(x: number, y: number, z: number, seed: number): number {
    return CaveShape.noise(x / MOUTH_SCALE, y / MOUTH_SCALE, z / MOUTH_SCALE, seed + 13) * 0.7
      + CaveShape.noise(x / (MOUTH_SCALE * 0.4), y / (MOUTH_SCALE * 0.4), z / (MOUTH_SCALE * 0.4), seed + 29) * 0.3;
  }

  /**
   * Calculates the maximum displacement caused by rough walls below the ground for a cave.
   * @param cave The cave structure.
   * @returns {number} The maximum displacement distance.
   */
  private static roughness(cave: TerrainCave): number {
    const rough = cave.rough ?? 0;
    if (rough <= 0 || !cave.nodes.length) return 0;
    let narrow = Infinity;
    for (const n of cave.nodes) narrow = Math.min(narrow, n.r);
    return Math.min(rough, 1) * 0.3 * narrow;
  }
}

/** The size of the mouth's bumps (m), and how far they move it at most, as a share of the narrowest radius. */
export const MOUTH_SCALE = 3.6;
/** How far a cave's mouth bumps move it at most, as a share of the narrowest radius: this much at the least roughness, up to MOUTH_SHARE[1] at 1. */
const MOUTH_SHARE: [number, number] = [0.3, 0.65];

/** The cave's mesh: positions and normals (3 per vertex), uvs (2 per vertex: metres below the ground, 0) and triangles. */
export interface CaveMesh {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

/** The most cave shapes the ground's shader cuts out of one chunk. */
export const MAX_CAVE_SHAPES = 16;

