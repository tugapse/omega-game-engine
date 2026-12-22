import { vec2, vec3 } from 'gl-matrix';
import { MeshData } from '../core/mesh';
import { SpriteSheet } from './sprite-sheet';

/** A rectangle of tiles, in cells: x, y of its bottom left, and its size. */
export interface TileRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A grid of tiles, `width` × `height` cells, each the number of a frame of a
 * tile set (a sprite sheet) or -1 for none. Cell (0, 0) is the bottom left,
 * and rows go up. Pure: no GL, for the tilemap behaviour and the editor.
 */
export class TileGrid {
  constructor(public width = 16, public height = 16, public tiles: number[] = new Array(width * height).fill(-1)) {
    if (tiles.length !== width * height) this.tiles = TileGrid.fit(tiles, width, height, width, height);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x: number, y: number): number {
    return this.inside(x, y) ? this.tiles[y * this.width + x] : -1;
  }

  /** Sets a cell; false when it was outside or already so. */
  set(x: number, y: number, tile: number): boolean {
    if (!this.inside(x, y)) return false;
    const i = y * this.width + x;
    const value = tile < 0 ? -1 : Math.floor(tile);
    if (this.tiles[i] === value) return false;
    this.tiles[i] = value;
    return true;
  }

  /** Changes the size, keeping the cells that still fit (from the bottom left). */
  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width)), h = Math.max(1, Math.floor(height));
    this.tiles = TileGrid.fit(this.tiles, this.width, this.height, w, h);
    this.width = w;
    this.height = h;
  }

  private static fit(tiles: readonly number[], fromW: number, fromH: number, w: number, h: number): number[] {
    const out = new Array(w * h).fill(-1);
    for (let y = 0; y < Math.min(h, fromH); y++) {
      for (let x = 0; x < Math.min(w, fromW); x++) out[y * w + x] = tiles[y * fromW + x] ?? -1;
    }
    return out;
  }

  /**
   * One quad per tile, `tileSize` world units wide, the grid's bottom left at
   * the origin, with the uvs of the tile's frame in a `columns` × `rows` tile set.
   */
  mesh(tileSize: number, columns: number, rows: number): MeshData {
    const vertices: vec3[] = [], normals: vec3[] = [], uvs: vec2[] = [], indices: number[] = [];
    const normal: vec3 = [0, 0, 1];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const tile = this.get(x, y);
        if (tile < 0) continue;
        const { scale, offset } = SpriteSheet.frameUv(columns, rows, tile, false, false, SpriteSheet.EDGE_INSET);
        const u0 = offset[0], v0 = offset[1], u1 = u0 + scale[0], v1 = v0 + scale[1];
        const x0 = x * tileSize, y0 = y * tileSize, x1 = x0 + tileSize, y1 = y0 + tileSize;
        const base = vertices.length;
        vertices.push([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]);
        normals.push(normal, normal, normal, normal);
        uvs.push([u0, v1], [u1, v1], [u1, v0], [u0, v0]);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    return new MeshData(vertices, normals, uvs, indices);
  }

  /**
   * The filled cells as few rectangles (runs along each row, joined with the
   * same run in the rows above): what the tilemap's colliders are made of.
   */
  solidRects(): TileRect[] {
    const open = new Map<string, TileRect>();
    const done: TileRect[] = [];
    for (let y = 0; y < this.height; y++) {
      const runs: TileRect[] = [];
      for (let x = 0; x < this.width; x++) {
        if (this.get(x, y) < 0) continue;
        const start = x;
        while (x + 1 < this.width && this.get(x + 1, y) >= 0) x++;
        runs.push({ x: start, y, width: x - start + 1, height: 1 });
      }
      const next = new Map<string, TileRect>();
      for (const run of runs) {
        const key = `${run.x}:${run.width}`;
        const above = open.get(key);
        if (above) {
          above.height++;
          open.delete(key);
          next.set(key, above);
        } else next.set(key, run);
      }
      for (const rect of open.values()) done.push(rect);
      open.clear();
      for (const [k, v] of next) open.set(k, v);
    }
    done.push(...open.values());
    return done.sort((a, b) => a.y - b.y || a.x - b.x);
  }
}
