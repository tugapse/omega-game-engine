import { TerrainGrid } from './terrain-data';
import { TerrainCave, CaveBox, CAVE_SURFACE_SINK, CaveMesh, CaveShape } from './terrain-cave';

/** A cave's mesh, and the holes it opens in the ground. */
export class CaveMesher {
  /**
   * Generates the mesh representing the rock surface surrounding a cave.
   * This includes the walls, floor, and roof, clipped by the terrain.
   * @param grid The terrain grid data.
   * @param cave The cave structure.
   * @param spacing The spacing between grid points for surface netting (default 0.5m).
   * @returns {CaveMesh} The generated mesh data.
   */
  static create(grid: TerrainGrid, cave: TerrainCave, spacing = 0.5): CaveMesh {
    const box = CaveShape.bounds(cave);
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
          field[at(i, j, k)] = Math.max(y - g, -CaveShape.distance(cave, x, y, z, g + CAVE_SURFACE_SINK - y));
        }
      }
    }
    const rock = (x: number, y: number, z: number) => {
      const h = grid.heightAt(x, z) ?? -Infinity;
      return Math.max(y - h + CAVE_SURFACE_SINK, -CaveShape.distance(cave, x, y, z, h - y));
    };
    /** Whether the ground (not the cave) makes the surface at a point. */
    const groundSide = (x: number, y: number, z: number) => {
      const h = grid.heightAt(x, z) ?? -Infinity;
      return y - h + CAVE_SURFACE_SINK > -CaveShape.distance(cave, x, y, z, h - y);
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
  static holes(grid: TerrainGrid, cx: number, cz: number, caves: TerrainCave[]): Uint8Array | null {
    const c = grid.get(cx, cz);
    if (!c) return null;
    const n = c.resolution, s = c.spacing, size = c.size;
    const chunkBox: CaveBox = [c.originX, -Infinity, c.originZ, c.originX + size, Infinity, c.originZ + size];
    const near = caves.filter((cave) => CaveShape.boxesMeet(CaveShape.bounds(cave), chunkBox));
    if (!near.length) return null;
    const inAir = (x: number, y: number, z: number) => near.some((cave) => CaveShape.distance(cave, x, y, z) < 0);
    // Which vertices' ground is in the air (row by row), over the caves' boxes only.
    const w = n + 1;
    const air = new Uint8Array(w * w);
    const boxes = near.map(CaveShape.bounds);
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

  /**
   * Generates a checksum based on the terrain height within a given bounding box.
   * This value changes when the underlying terrain changes, signaling that the cave mesh needs recalculation.
   * @param grid The terrain grid.
   * @param box The bounding box to check.
   * @returns {number} The calculated checksum value.
   */
  static groundChecksum(grid: TerrainGrid, box: CaveBox): number {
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
}
