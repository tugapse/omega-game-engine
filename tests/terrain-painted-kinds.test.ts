import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: (_, name) => (name === 'REPEAT' ? 10497 : name === 'CLAMP_TO_EDGE' ? 33071 : 0) });
});
import {
  GrassTiles, INSTANCE_FLOATS, PaintedKinds, PlantChannel, PlantChannels, PropEntries, PropTiles, TerrainBrush, TerrainGrid, TerrainHistory, TerrainPropEntry, TerrainScatter,
} from '../src';

const BRUSH = { radius: 12, strength: 1, hardness: 0.9 };
const none = (_x: number, _z: number, out: Float32Array) => out.fill(0);

function painted(channel: PlantChannel, mark: number): TerrainGrid {
  const grid = new TerrainGrid({ size: 64, resolution: 32, splatResolution: 64 });
  grid.add(0, 0);
  for (let i = 0; i < 20; i++) TerrainBrush.paintPlants(grid, PlantChannels.index(channel), 20, 20, BRUSH, 0.1, 'draw', mark);
  return grid;
}
const entry = (mark?: number, rest: Partial<TerrainPropEntry> = {}) => PropEntries.create('asset://x', { layers: [0], ...rest, ...(mark ? { mark } : {}) });

describe('Painting one kind by itself', () => {
  it('remembers which one where it is drawn, and forgets it when it is restored or erased', () => {
    const grid = painted('trees', 3), c = grid.get(0, 0)!;
    expect(grid.plantKindAt(20, 20, 0)).toBe(3);
    expect(grid.plantKindAt(50, 50, 0)).toBe(0);
    expect(grid.plantKindAt(20, 20, 1)).toBe(0);
    TerrainBrush.paintPlants(grid, 0, 20, 20, { ...BRUSH, radius: 30 }, 1, 'erase');
    expect(c.plantKinds).toBeNull();
  });

  it('goes back with the stroke', () => {
    const grid = painted('trees', 3), history = new TerrainHistory();
    history.begin('plants');
    history.saveAround(grid, 20, 20, 12);
    TerrainBrush.paintPlants(grid, 0, 20, 20, BRUSH, 1, 'draw', 5);
    history.end();
    expect(grid.plantKindAt(20, 20, 0)).toBe(5);
    history.undo(grid);
    expect(grid.plantKindAt(20, 20, 0)).toBe(3);
    history.redo(grid);
    expect(grid.plantKindAt(20, 20, 0)).toBe(5);
  });

  it('gives marks that stay with their entry', () => {
    expect(PaintedKinds.free([{ mark: 1 }, {}, { mark: 3 }])).toBe(2);
    expect(PaintedKinds.chosen(3, [{ mark: 1 }, { mark: 3 }])).toBe(1);
    expect(PaintedKinds.chosen(9, [{ mark: 1 }])).toBe(-1);
    expect(PropEntries.read([{ asset: 'a', mark: 4 }, { asset: 'b', mark: 'x' }]).map((e) => e.mark)).toEqual([4, undefined]);
  });

  it('plants only that tree there, also one that grows nowhere by itself', () => {
    const grid = painted('trees', 2), species = [{ layers: [0], mark: 1 }, { layers: [0], mark: 2, weight: 0, maxSlope: 1 }];
    const items = TerrainScatter.place(grid, grid.get(0, 0)!, species, (_x, _z, out) => { out.fill(0); out[0] = 1; return out; }, { density: 1, cell: 2, woods: 0 });
    const near = items.filter((i) => Math.hypot(i.x - 20, i.z - 20) < 8), far = items.filter((i) => Math.hypot(i.x - 20, i.z - 20) > 14);
    expect(near.length).toBeGreaterThan(10);
    expect(near.every((i) => i.species === 1)).toBe(true);
    expect(far.length).toBeGreaterThan(10);
    expect(far.every((i) => i.species === 0)).toBe(true);
  });

  it('puts only that prop on the tiles, and any when it was taken from the library', () => {
    const grid = painted('grass', 2);
    const counts = (entries: TerrainPropEntry[]) => PropTiles.create(grid, 1, 1, 16, none, entries, [0], {
      seed: 1, density: 4, water: null, shore: 0, fill: false, channel: 1, clusters: 0, smallMostly: false, tint: [0.5, 0.5], sinks: [],
    }).map((g) => g.count);
    const [a, b] = counts([entry(1), entry(2)]);
    expect(a).toBe(0);
    expect(b).toBeGreaterThan(50);
    expect(counts([entry(1), entry(4)]).every((n) => n > 20)).toBe(true);
  });

  it('keeps the other kinds of grass out', () => {
    const grid = painted('grass', 2), all = [{ mark: 1 }, { mark: 2 }];
    const count = (here: typeof all) => GrassTiles.create(grid, 1, 1, 16, none, { density: 4, layers: [0], fill: false, kinds: { here, all } }).count;
    expect(count([all[0]])).toBe(0);
    expect(count([all[1]])).toBeGreaterThan(50);
    const { data, count: n } = GrassTiles.create(grid, 1, 1, 16, none, { density: 4, layers: [0], fill: false });
    const [first, second] = GrassTiles.split(data, n, all.map(() => ({ weight: 1, height: 1, width: 1 })), 1, 0.7, () => 1);
    expect([first.count, second.count]).toEqual([0, n]);
    expect(second.data.length).toBe(n * INSTANCE_FLOATS);
  });
});
