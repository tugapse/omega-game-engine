import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { TerrainGrid, TerrainPebblesBehaviour, PLANT_CHANNELS, PLANTS_NEUTRAL, STONES_CHANNEL, PebbleTiles } from '../src';

const gl = {} as WebGL2RenderingContext;

function flatGround(height = 2, layer = 1): { grid: TerrainGrid; cover: (x: number, z: number, out: Float32Array) => Float32Array } {
  const grid = new TerrainGrid({ resolution: 16, size: 32, heightRange: [-64, 192], splatResolution: 16 });
  grid.add(0, 0).heights.fill(height);
  return { grid, cover: (_x, _z, out) => { out.fill(0); out[layer] = 1; return out; } };
}

const count = (tile: { count: number }[]) => tile.reduce((s, t) => s + t.count, 0);

describe('terrain-pebbles', () => {
  it('lays stones on its layers, the same every time, sunk into the ground', () => {
    const g = flatGround(2, 1);
    const a = PebbleTiles.create(g, 0, 0, 16, { layers: [1], density: 2, clusters: 0 });
    const b = PebbleTiles.create(g, 0, 0, 16, { layers: [1], density: 2, clusters: 0 });
    expect(count(a)).toBeGreaterThan(300);
    expect(a.map((t) => Array.from(t.data.subarray(0, t.count * 8)))).toEqual(b.map((t) => Array.from(t.data.subarray(0, t.count * 8))));
    const t = a.find((x) => x.count)!;
    expect(t.data[1]).toBeLessThan(2); // y below the ground
    expect(t.data[4]).toBeGreaterThanOrEqual(0.06); // width within the sizes
    expect(t.data[4]).toBeLessThanOrEqual(0.3);
  });

  it('lays none on other layers, under the water, off the terrain or without layers', () => {
    const g = flatGround(2, 0);
    expect(count(PebbleTiles.create(g, 0, 0, 16, { layers: [1] }))).toBe(0);
    expect(count(PebbleTiles.create(flatGround(2, 1), 0, 0, 16, { layers: [1], water: 5 }))).toBe(0);
    expect(count(PebbleTiles.create(flatGround(2, 1), 5, 5, 16, { layers: [1] }))).toBe(0);
    expect(count(PebbleTiles.create(flatGround(2, 1), 0, 0, 16, { layers: [] }))).toBe(0);
  });

  it('lays none on ground steeper than its max slope', () => {
    const g = flatGround(0, 1);
    const c = g.grid.get(0, 0)!;
    for (let j = 0; j <= 16; j++) for (let i = 0; i <= 16; i++) c.heights[j * 17 + i] = i * 4; // 63° slope
    expect(count(PebbleTiles.create(g, 0, 0, 16, { layers: [1], maxSlope: 40, clusters: 0 }))).toBe(0);
    expect(count(PebbleTiles.create(g, 0, 0, 16, { layers: [1], maxSlope: 80, clusters: 0 }))).toBeGreaterThan(0);
  });

  it('lays them where painted only, without auto-fill, and paints them out over the layers', () => {
    const g = flatGround(2, 1);
    const c = g.grid.get(0, 0)!;
    expect(count(PebbleTiles.create(g, 0, 0, 16, { layers: [1], fill: false, clusters: 0 }))).toBe(0);
    const mask = new Uint8Array(16 * 16 * PLANT_CHANNELS).fill(PLANTS_NEUTRAL);
    for (let i = 0; i < 16 * 8; i++) mask[i * PLANT_CHANNELS + STONES_CHANNEL] = 255; // the half at z < 16 painted in
    c.setPlants(mask);
    const painted = PebbleTiles.create(g, 0, 0, 16, { layers: [], fill: false, clusters: 0, density: 2 });
    expect(count(painted)).toBeGreaterThan(100);
    for (const t of painted) for (let k = 0; k < t.count; k++) expect(t.data[k * 8 + 2]).toBeLessThan(16);
    for (let i = 0; i < 16 * 8; i++) mask[i * PLANT_CHANNELS + STONES_CHANNEL] = 0; // painted out
    c.setPlants(mask);
    for (const t of PebbleTiles.create(g, 0, 0, 16, { layers: [1], clusters: 0, density: 2 })) for (let k = 0; k < t.count; k++) expect(t.data[k * 8 + 2]).toBeGreaterThanOrEqual(16);
  });

  it('saves and loads its numbers and lists', () => {
    const p = new TerrainPebblesBehaviour(gl);
    p.layers = [1, 2]; p.size = [0.1, 0.5]; p.color = [0.2, 0.3, 0.4]; p.density = 3; p.autoFill = false;
    const back = new TerrainPebblesBehaviour(gl);
    back.fromJson(JSON.parse(JSON.stringify(p.toJsonObject())));
    expect(back.layers).toEqual([1, 2]);
    expect(back.size).toEqual([0.1, 0.5]);
    expect(back.color).toEqual([0.2, 0.3, 0.4]);
    expect(back.density).toBe(3);
    expect(back.autoFill).toBe(false);
  });
});
