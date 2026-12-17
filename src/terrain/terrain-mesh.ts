// A chunk's mesh as plain arrays: the vertices of its height grid, then a
// skirt (a copy of the border vertices hung below it), and index lists for
// each level of detail. No WebGL, so it is tested in Node.
//
// Vertex (i, j) of the grid is number j·(N+1) + i. The skirt follows: side 0
// (j = 0), side 1 (i = N), side 2 (j = N), side 3 (i = 0), N+1 vertices each,
// k along the side, so skirt vertex k of side s is (N+1)2 + s·(N+1) + k.
// Chunks drawn at different levels of detail leave cracks along their shared
// border; the skirts hang down into them and hide them.
import { TerrainChunkData, TerrainGrid } from './terrain-data';

/** Levels of detail: level L draws every 2^L-th vertex. */
export const TERRAIN_LODS = 4;

/** A chunk's mesh: its vertices, indices and levels of detail. */
export class ChunkMesh {
  /**
   * Vertices of a chunk mesh: the grid and the skirt.
   * @param n The resolution of the terrain chunk (N).
   * @returns The total number of vertices in the chunk mesh.
   */
  static vertexCount(n: number): number {
    return (n + 1) * (n + 1) + 4 * (n + 1);
  }

  /**
   * The grid vertex under skirt vertex k of side s.
   * @param n The resolution of the terrain chunk (N).
   * @param side The side of the skirt (0=bottom, 1=right, 2=top, 3=left).
   * @param k The index along the side.
   * @returns A tuple [i, j] representing the grid coordinates.
   */
  static skirtSource(n: number, side: number, k: number): [number, number] {
    switch (side) {
      case 0: return [k, 0];
      case 1: return [n, k];
      case 2: return [k, n];
      default: return [0, k];
    }
  }

  /**
   * The triangles of level `lod`: the grid every 2^lod vertices (the same
   * diagonal as heightAt), then the skirt walls, both ways round so they show
   * from either side whatever the culling.
   *
   * With `holes` (a chunk's mask, N2 cells), a cell of the level is left out
   * when every cell of level 0 under it is open (1; edges, 2, are drawn): up close the holes are
   * exact, and far away a small hole closes rather than grows (a hole drawn
   * bigger than it is would show the void beside a cave). The skirt is left out
   * along a cell that is left out.
   *
   * @param n The resolution of the terrain chunk.
   * @param lod The level of detail to use.
   * @param holes Optional mask indicating which cells are holes.
   * @returns A Uint32Array containing the indices for the mesh triangles.
   */
  static indices(n: number, lod: number, holes: Uint8Array | null = null): Uint32Array {
    const st = Math.min(1 << lod, n);
    const cells = n / st;
    const w = n + 1;
    // Which cells of this level are holes.
    let open: Uint8Array | null = null;
    let holeCount = 0;
    if (holes) {
      open = new Uint8Array(cells * cells);
      for (let cj = 0; cj < cells; cj++) {
        for (let ci = 0; ci < cells; ci++) {
          let all = 1;
          for (let j = cj * st; all && j < (cj + 1) * st; j++) {
            for (let i = ci * st; i < (ci + 1) * st; i++) if (holes[j * n + i] !== 1) { all = 0; break; }
          }
          open[cj * cells + ci] = all;
          holeCount += all;
        }
      }
    }
    const isOpen = (ci: number, cj: number) => !!open && open[cj * cells + ci] === 1;
    let skirtOpen = 0;
    if (open) for (let k = 0; k < cells; k++) skirtOpen += +isOpen(k, 0) + +isOpen(cells - 1, k) + +isOpen(k, cells - 1) + +isOpen(0, k);
    const out = new Uint32Array((cells * cells - holeCount) * 6 + (4 * cells - skirtOpen) * 12);
    let o = 0;
    for (let j = 0; j < n; j += st) {
      for (let i = 0; i < n; i += st) {
        if (isOpen(i / st, j / st)) continue;
        const a = j * w + i, b = (j + st) * w + i, c = (j + st) * w + i + st, d = j * w + i + st;
        out[o++] = a; out[o++] = b; out[o++] = c;
        out[o++] = a; out[o++] = c; out[o++] = d;
      }
    }
    const skirt = w * w;
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k < n; k += st) {
        const q = k / st, last = cells - 1;
        const cell: [number, number] = side === 0 ? [q, 0] : side === 1 ? [last, q] : side === 2 ? [q, last] : [0, q];
        if (isOpen(cell[0], cell[1])) continue;
        const [i0, j0] = ChunkMesh.skirtSource(n, side, k), [i1, j1] = ChunkMesh.skirtSource(n, side, k + st);
        const g0 = j0 * w + i0, g1 = j1 * w + i1;
        const s0 = skirt + side * w + k, s1 = skirt + side * w + k + st;
        out[o++] = g0; out[o++] = s0; out[o++] = s1;
        out[o++] = g0; out[o++] = s1; out[o++] = g1;
        out[o++] = g0; out[o++] = s1; out[o++] = s0;
        out[o++] = g0; out[o++] = g1; out[o++] = s1;
      }
    }
    return out;
  }

  /**
   * A chunk's ground as a triangle mesh for a collider, in the chunk's own
   * space (its corner at the origin), without its holes, edges included (the
   * edges' ground is in the caves' meshes, which collide too): what a chunk with
   * holes collides with, since a heightfield collider cannot have any.
   *
   * @param c The terrain chunk data containing heights and hole information.
   * @returns An object containing the vertices (flat array) and indices (flat array) for the collision mesh.
   */
  static collision(c: TerrainChunkData): { vertices: number[]; indices: number[] } {
    const n = c.resolution, w = n + 1, s = c.spacing;
    const vertices = new Array<number>(w * w * 3);
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const v = j * w + i;
        vertices[v * 3] = i * s;
        vertices[v * 3 + 1] = c.heights[v];
        vertices[v * 3 + 2] = j * s;
      }
    }
    const indices: number[] = [];
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        if (c.isHole(i, j)) continue;
        const a = j * w + i, b = (j + 1) * w + i, cc = (j + 1) * w + i + 1, d = j * w + i + 1;
        indices.push(a, b, cc, a, cc, d);
      }
    }
    return { vertices, indices };
  }

  /**
   * Writes a chunk's vertices: positions in the chunk's own space (its corner
   * at the origin), smooth normals read across the borders, and UVs 0 to 1 over
   * the chunk (for its splat). The skirt hangs `skirtDepth` m below the border.
   *
   * @param grid The global terrain grid structure used for normal lookups.
   * @param c The terrain chunk data.
   * @param skirtDepth The depth the skirt should hang below the border.
   * @param positions A Float32Array to store vertex positions (x, y, z).
   * @param normals A Float32Array to store vertex normals (nx, ny, nz).
   * @param uvs A Float32Array to store texture coordinates (u, v).
   */
  static fillVertices(
    grid: TerrainGrid, c: TerrainChunkData, skirtDepth: number,
    positions: Float32Array, normals: Float32Array, uvs: Float32Array,
  ): void {
    const n = c.resolution, w = n + 1, s = c.spacing;
    const gi0 = c.cx * n, gj0 = c.cz * n;
    const nrm = new Float32Array(3);
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const v = j * w + i;
        positions[v * 3] = i * s;
        positions[v * 3 + 1] = c.heights[v];
        positions[v * 3 + 2] = j * s;
        grid.vertexNormal(gi0 + i, gj0 + j, nrm as any);
        normals[v * 3] = nrm[0]; normals[v * 3 + 1] = nrm[1]; normals[v * 3 + 2] = nrm[2];
        uvs[v * 2] = i / n;
        uvs[v * 2 + 1] = j / n;
      }
    }
    const skirt = w * w;
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k <= n; k++) {
        const [i, j] = ChunkMesh.skirtSource(n, side, k);
        const g = j * w + i, v = skirt + side * w + k;
        positions[v * 3] = positions[g * 3];
        positions[v * 3 + 1] = positions[g * 3 + 1] - skirtDepth;
        positions[v * 3 + 2] = positions[g * 3 + 2];
        normals[v * 3] = normals[g * 3]; normals[v * 3 + 1] = normals[g * 3 + 1]; normals[v * 3 + 2] = normals[g * 3 + 2];
        uvs[v * 2] = uvs[g * 2];
        uvs[v * 2 + 1] = uvs[g * 2 + 1];
      }
    }
  }

  /**
   * The level of detail for a chunk `distance` m away (from the camera to the
   * nearest point of its box): level L up to distances[L], the last beyond.
   *
   * @param distance The distance from the camera to the chunk.
   * @param distances An array defining the distance thresholds for each LOD level.
   * @returns The appropriate LOD level (0 to TERRAIN_LODS - 1).
   */
  static chooseLod(distance: number, distances: number[]): number {
    for (let l = 0; l < distances.length; l++) if (distance < distances[l]) return l;
    return Math.min(distances.length, TERRAIN_LODS - 1);
  }
}

