// Grass around the camera, a square tile at a time: tiles are made as the camera
// comes near, the nearest first, made again when their ground changes, and dropped
// as it goes. What a tile draws is up to who makes it.
import type { TerrainBehaviour } from '../terrain-behaviour';
import type { TerrainChunkData } from '../terrain-data';

/** Something drawn on a tile. */
export interface GrassPart {
  /** How many instances are drawn now. */
  readonly drawn: number;
  /**
   * Before each frame.
   * @param near The distance to the nearest point of the tile (m).
   * @param far The distance to its furthest.
   * @param share How much of its grass to draw (0 to 1).
   */
  place(near: number, far: number, share: number): void;
  drop(): void;
}

/** Where the grass is wanted, and how. */
export interface GrassFieldView {
  terrain: TerrainBehaviour;
  /** The camera, in the terrain's space. */
  x: number;
  z: number;
  /** Its height over the ground. */
  above: number;
  /** Metres from the camera with grass. */
  radius: number;
  /** A tile's side (m), and how many to make a frame. */
  size: number;
  perFrame: number;
  /** Makes no tiles for now. */
  hold: boolean;
  /** Changes with whatever changes the tiles. */
  key: string;
  share(distance: number): number;
  make(tx: number, tz: number): GrassPart[];
}

interface Tile { key: string; parts: GrassPart[] }

export class GrassField {
  private readonly tiles = new Map<string, Tile>();

  get drawn(): number {
    let n = 0;
    for (const t of this.tiles.values()) for (const p of t.parts) n += p.drawn;
    return n;
  }

  /** Brings the tiles up to date; how many were made. */
  refresh(v: GrassFieldView): number {
    const want = new Set<string>(), grid = v.terrain.grid;
    let made = 0;
    for (const [tx, tz, d] of GrassField.around(v)) {
      const [cx, cz] = grid.cellAt((tx + 0.5) * v.size, (tz + 0.5) * v.size), chunk = grid.get(cx, cz);
      if (!chunk) continue;
      const id = `${tx},${tz}`, key = `${GrassField.versions(chunk)}:${v.key}`;
      want.add(id);
      let tile = this.tiles.get(id);
      if (tile?.key !== key && !v.hold && made < v.perFrame) {
        made++;
        tile?.parts.forEach((p) => p.drop());
        tile = { key, parts: v.make(tx, tz) };
        this.tiles.set(id, tile);
      }
      if (!tile) continue;
      const near = Math.hypot(d, v.above), far = Math.hypot(d + v.size * Math.SQRT2, v.above), share = v.share(near);
      for (const p of tile.parts) p.place(near, far, share);
    }
    for (const [id, t] of this.tiles) {
      if (want.has(id)) continue;
      t.parts.forEach((p) => p.drop());
      this.tiles.delete(id);
    }
    return made;
  }

  clear(): void {
    for (const t of this.tiles.values()) t.parts.forEach((p) => p.drop());
    this.tiles.clear();
  }

  /** The tiles in reach and how far each is, nearest first. */
  private static around(v: GrassFieldView): [number, number, number][] {
    // From high above, the grass is out of reach horizontally too.
    const reach = Math.sqrt(Math.max(0, v.radius * v.radius - v.above * v.above)), size = v.size, out: [number, number, number][] = [];
    if (reach <= 0) return out;
    for (let tz = Math.floor((v.z - reach) / size); tz <= Math.floor((v.z + reach) / size); tz++) {
      for (let tx = Math.floor((v.x - reach) / size); tx <= Math.floor((v.x + reach) / size); tx++) {
        const d = Math.hypot((tx + 0.5) * size - v.x, (tz + 0.5) * size - v.z) - size * Math.SQRT1_2;
        if (d < reach) out.push([tx, tz, Math.max(0, d)]);
      }
    }
    return out.sort((a, b) => a[2] - b[2]);
  }

  private static versions(c: TerrainChunkData): string {
    return `${c.heightVersion}:${c.splatVersion}:${c.plantsVersion}:${c.biomeVersion}`;
  }
}
