import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { TerrainGrid, TerrainOutcropsBehaviour, PLANT_CHANNELS, PLANTS_NEUTRAL, ROCKS_CHANNEL, OutcropRocks } from '../src';

const gl = {} as WebGL2RenderingContext;

/** A 256 m chunk sloping at `degrees` along x. */
function slopedGround(degrees: number, layer = 2) {
  const grid = new TerrainGrid({ resolution: 32, size: 256, heightRange: [-64, 512], splatResolution: 16 });
  const c = grid.add(0, 0);
  const rise = Math.tan(degrees * Math.PI / 180);
  for (let j = 0; j <= 32; j++) for (let i = 0; i <= 32; i++) c.heights[j * 33 + i] = i * 8 * rise;
  return { grid, c, cover: (_x: number, _z: number, out: Float32Array) => { out.fill(0); out[layer] = 1; return out; } };
}

const auto = { density: 1, cell: 40, clusters: 0, fill: true };

describe('terrain-outcrops', () => {
  it('lie along the hillside, their long side across the slope', () => {
    // It climbs along x, so level ground runs along z.
    const g = slopedGround(30), rocks = OutcropRocks.place(g, g.c, 6, auto);
    const spread = (axis: 'x' | 'z') => { let sum = 0; for (let i = 1; i < rocks.length; i++) { const d = Math.abs(rocks[i][axis] - rocks[i - 1][axis]); if (d < 25) sum += d; } return sum; };
    expect(spread('z')).toBeGreaterThan(spread('x') * 1.5);
    // The turn takes a rock's own x to (cos, sin) of x and z.
    for (const r of rocks) expect(Math.abs(Math.sin(r.turn))).toBeGreaterThan(0.9);
  });

  it('puts clusters of big rocks on slopes in its band, sunk into the ground, the same every time', () => {
    const g = slopedGround(30);
    const a = OutcropRocks.place(g, g.c, 6, auto);
    const b = OutcropRocks.place(g, g.c, 6, auto);
    expect(a.length).toBeGreaterThan(20);
    expect(a).toEqual(b);
    for (const r of a) {
      expect(r.y).toBeLessThan(g.grid.heightAt(r.x, r.z)!);
      expect(r.width).toBeGreaterThan(1);
    }
  });

  it('leaves flat ground, ground too steep, other layers and the water alone', () => {
    const flat = slopedGround(0);
    expect(OutcropRocks.place(flat, flat.c, 6, auto).length).toBe(0);
    const cliff = slopedGround(75);
    expect(OutcropRocks.place(cliff, cliff.c, 6, { ...auto, slope: [18, 55] }).length).toBe(0);
    const g = slopedGround(30, 0);
    expect(OutcropRocks.place(g, g.c, 6, { ...auto, layers: [2] }).length).toBe(0);
    expect(OutcropRocks.place(g, g.c, 6, { ...auto, water: 1000 }).length).toBe(0);
  });

  it('without auto-fill, stands only where painted (on any slope), and painting out takes them away', () => {
    const g = slopedGround(0);
    expect(OutcropRocks.place(g, g.c, 6, { density: 1, cell: 40 }).length).toBe(0);
    const mask = new Uint8Array(16 * 16 * PLANT_CHANNELS).fill(PLANTS_NEUTRAL);
    for (let i = 0; i < 16 * 8; i++) mask[i * PLANT_CHANNELS + ROCKS_CHANNEL] = 255; // the half at z < 128
    g.c.setPlants(mask);
    const painted = OutcropRocks.place(g, g.c, 6, { density: 1, cell: 40, clusters: 0 });
    expect(painted.length).toBeGreaterThan(0);
    // Candidates stand in the painted half (their rocks spread a little around them).
    expect(Math.max(...painted.map((r) => r.z))).toBeLessThan(128 + 30);

    const s = slopedGround(30);
    const m2 = new Uint8Array(16 * 16 * PLANT_CHANNELS).fill(PLANTS_NEUTRAL);
    for (let i = 0; i < 16 * 16; i++) m2[i * PLANT_CHANNELS + ROCKS_CHANNEL] = 0;
    s.c.setPlants(m2);
    expect(OutcropRocks.place(s, s.c, 6, auto).length).toBe(0);
  });

  it('gives a tile the rocks standing in it: two halves make the whole', () => {
    const g = slopedGround(30);
    const whole = OutcropRocks.place(g, { x: 0, z: 0, size: 256 }, 6, auto);
    const halves = [0, 128].flatMap((z) => [0, 128].flatMap((x) => OutcropRocks.place(g, { x, z, size: 128 }, 6, auto)));
    expect(whole.length).toBeGreaterThan(0);
    expect(halves.length).toBe(whole.length);
    expect(whole).toEqual(OutcropRocks.place(g, g.c, 6, auto));
  });

  it('makes long rock meshes with the cave depth in u, and packs rocks per mesh', () => {
    const meshes = OutcropRocks.meshes(3);
    for (const m of meshes) {
      expect(m.uvs.every((u) => u[0] === 3)).toBe(true);
      const xs = m.vertices.map((v) => v[0]), zs = m.vertices.map((v) => v[2]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(Math.max(...zs) - Math.min(...zs));
    }
    const lists = OutcropRocks.instances([
      { variant: 0, x: 1, y: 2, z: 3, turn: 0.5, width: 4, height: 5 },
      { variant: 2, x: 6, y: 7, z: 8, turn: 0, width: 9, height: 10 },
    ], 3);
    expect(lists.map((l) => l.length / 8)).toEqual([1, 0, 1]);
    expect(Array.from(lists[0].subarray(0, 6))).toEqual([1, 2, 3, 0.5, 4, 5]);
  });

  it('saves and loads its numbers and pairs; new ones only grow where painted', () => {
    const o = new TerrainOutcropsBehaviour(gl);
    expect(o.autoFill).toBe(false);
    o.size = [5, 50]; o.slope = [10, 60]; o.layers = [2]; o.terrainTextures = false; o.density = 0.8; o.autoFill = true;
    const back = new TerrainOutcropsBehaviour(gl);
    back.fromJson(JSON.parse(JSON.stringify(o.toJsonObject())));
    expect(back.size).toEqual([5, 50]);
    expect(back.slope).toEqual([10, 60]);
    expect(back.layers).toEqual([2]);
    expect(back.terrainTextures).toBe(false);
    expect(back.density).toBe(0.8);
    expect(back.autoFill).toBe(true);
  });
});
