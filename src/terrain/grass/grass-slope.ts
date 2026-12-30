// Tufts stand on the slope of their ground: the lean of the ground goes with each
// instance, packed in the number that is otherwise its wind phase (GRASS_BLADES in
// default.vert unpacks it, and takes the phase from the tuft's place).
import { INSTANCE_FLOATS } from '../../core/render/instancing';
import type { TerrainGrid } from '../terrain-data';

const STEPS = 4096, PER_UNIT = 1024, LIMIT = 1.99, REACH = 0.25;

export class GrassSlope {
  /** Two slopes (rise over run, within 2) in one float. */
  static pack(sx: number, sz: number): number {
    const q = (s: number) => Math.round((Math.min(Math.max(s, -LIMIT), LIMIT) + 2) * PER_UNIT);
    return q(sx) * STEPS + q(sz);
  }

  static unpack(packed: number): [number, number] {
    return [Math.floor(packed / STEPS) / PER_UNIT - 2, (packed % STEPS) / PER_UNIT - 2];
  }

  /** Gives each of the first `count` instances the slope of the ground under it. */
  static write(grid: TerrainGrid, data: Float32Array, count: number): void {
    for (let i = 0; i < count; i++) {
      const k = i * INSTANCE_FLOATS, x = data[k], z = data[k + 2];
      const x0 = grid.heightAt(x - REACH, z), x1 = grid.heightAt(x + REACH, z), z0 = grid.heightAt(x, z - REACH), z1 = grid.heightAt(x, z + REACH);
      const sx = x0 === undefined || x1 === undefined ? 0 : (x1 - x0) / (2 * REACH), sz = z0 === undefined || z1 === undefined ? 0 : (z1 - z0) / (2 * REACH);
      data[k + 7] = GrassSlope.pack(sx, sz);
    }
  }
}
