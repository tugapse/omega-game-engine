/** Biomes: a base layer of altitude that picks the relief, layers and plants of each region. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  BIOME_MAP_SIZE,
  MAX_BIOMES,
  SceneEntity,
  TerrainBehaviour,
  TerrainGrid,
  TerrainRelief,
  TerrainLayers,
  Heightmaps,
  Biomes,
} from '../src';

const sum = (a: ArrayLike<number>) => Array.from(a).reduce((s, v) => s + v, 0);

function terrain(cells: [number, number][] = [[0, 0]]): TerrainBehaviour {
  const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
  const t = new TerrainBehaviour(gl);
  for (const [cx, cz] of cells) t.grid.add(cx, cz);
  new SceneEntity('Terrain').addBehaviour(t);
  return t;
}

describe('Biomes.weightsFromBase', () => {
  const o = Biomes.defaults();
  it('sums to 1 everywhere and picks the band the base is in', () => {
    for (let b = 0; b <= 1; b += 0.01) expect(sum(Biomes.weightsFromBase(o, b))).toBeCloseTo(1, 5);
    expect(Biomes.weightsFromBase(o, 0.1)[0]).toBeCloseTo(1);
    expect(Biomes.weightsFromBase(o, 0.5)[1]).toBeCloseTo(1);
    expect(Biomes.weightsFromBase(o, 0.99)[3]).toBeCloseTo(1);
  });
  it('fades between neighbours on the edge', () => {
    const w = Biomes.weightsFromBase(o, o.biomes[0].upTo);
    expect(w[0]).toBeCloseTo(0.5);
    expect(w[1]).toBeCloseTo(0.5);
  });
});

describe('Biomes.applyOverrides', () => {
  const box = { x0: 0, z0: 0, x1: 64, z1: 64, biome: 2 };
  it('fills its chunk, fades out over the spread and keeps the sum 1', () => {
    const inside = Biomes.applyOverrides(new Float32Array([1, 0, 0, 0]), 30, 30, [box], 40);
    expect(inside[2]).toBeCloseTo(1);
    const near = Biomes.applyOverrides(new Float32Array([1, 0, 0, 0]), 84, 30, [box], 40);
    expect(near[2]).toBeGreaterThan(0.2);
    expect(near[2]).toBeLessThan(0.8);
    expect(sum(near)).toBeCloseTo(1);
    const far = Biomes.applyOverrides(new Float32Array([1, 0, 0, 0]), 200, 30, [box], 40);
    expect(far[0]).toBeCloseTo(1);
  });
});

describe('TerrainRelief.field with biomes', () => {
  const area = { x0: 0, z0: 0, x1: 4000, z1: 4000 };
  it('is the plain relief without biomes, and has no weights', () => {
    const f = TerrainRelief.field({ seed: 3 }, area);
    expect(f.biomes).toBeNull();
    expect(f.height(123, 456)).toBe(TerrainRelief.heightField({ seed: 3 }, area)(123, 456));
  });
  it('only adds to the relief: with nothing to add it is the relief exactly', () => {
    const biomes = { ...Biomes.defaults(), height: 0, offset: 0 };
    const opts = { seed: 3, scale: 200, amplitude: 70, ridges: 0.4, sharpness: 1.3, octaves: 5 };
    const plain = TerrainRelief.heightField(opts, area), withB = TerrainRelief.heightField({ ...opts, biomes }, area);
    for (let x = 0; x < 4000; x += 333) expect(withB(x, 1234)).toBe(plain(x, 1234));
  });
  it('the relief\'s own numbers still change the ground with biomes on', () => {
    const biomes = Biomes.defaults();
    const a = TerrainRelief.heightField({ seed: 3, amplitude: 40, biomes }, area), b = TerrainRelief.heightField({ seed: 3, amplitude: 120, biomes }, area);
    let diff = 0;
    for (let x = 0; x < 4000; x += 200) diff += Math.abs(a(x, 700) - b(x, 700));
    expect(diff).toBeGreaterThan(50);
  });
  it('the base adds its offset and noise without clamping: twice the height, twice what it adds', () => {
    const at = (height: number, offset: number) => {
      const biomes = { ...Biomes.defaults(), height, offset, biomes: [Biomes.make('Only', 1)] };
      const plain = TerrainRelief.heightField({ seed: 3 }, area), f = TerrainRelief.heightField({ seed: 3, biomes }, area);
      return [100, 900, 2500, 3700].map((x) => f(x, 1500) - plain(x, 1500));
    };
    const one = at(50, 0), two = at(100, 0), up = at(50, 10);
    one.forEach((v, i) => { expect(two[i]).toBeCloseTo(v * 2, 6); expect(up[i]).toBeCloseTo(v + 10, 6); });
    expect(new Set(one.map((v) => v.toFixed(3))).size).toBe(4); // no flat cap
  });
  it('biomes only read the height noise: they never change the height', () => {
    const one = Biomes.defaults(), other = Biomes.defaults();
    other.biomes = [Biomes.make('Only', 1, { trees: 0, layers: [0] })];
    const a = TerrainRelief.heightField({ seed: 3, biomes: one }, area), b = TerrainRelief.heightField({ seed: 3, biomes: other }, area);
    for (let x = 0; x < 4000; x += 400) expect(b(x, 900)).toBe(a(x, 900));
  });
  it('gives low ground where the lowlands are and high where the peaks are', () => {
    const biomes = Biomes.defaults();
    const f = TerrainRelief.field({ seed: 5, biomes }, area);
    let low = 0, high = 0, nLow = 0, nHigh = 0;
    for (let x = 0; x < 4000; x += 40) {
      for (let z = 0; z < 4000; z += 40) {
        const w = f.biomes!(x, z);
        expect(sum(w)).toBeCloseTo(1, 4);
        if (w[0] > 0.99) { low += f.height(x, z); nLow++; }
        if (w[2] + w[3] > 0.99) { high += f.height(x, z); nHigh++; }
      }
    }
    expect(nLow).toBeGreaterThan(0);
    expect(nHigh).toBeGreaterThan(0);
    expect(high / nHigh).toBeGreaterThan(low / nLow + 15);
  });
  it('a chunk with its own biome changes the biome there, not the height', () => {
    const biomes = Biomes.defaults();
    const plain = TerrainRelief.field({ seed: 5, biomes }, area);
    const own = TerrainRelief.field({ seed: 5, biomes }, area, null, [{ x0: 0, z0: 0, x1: 64, z1: 64, biome: 3 }]);
    expect(own.biomes!(32, 32)[3]).toBeCloseTo(1);
    for (let x = 0; x < 64; x += 8) expect(own.height(x, 30)).toBe(plain.height(x, 30));
  });
  it('TerrainRelief.generate joins chunks and lists the chunks own biomes', () => {
    const g = new TerrainGrid();
    g.add(0, 0); g.add(1, 0).biome = 3;
    TerrainRelief.generate(g, { seed: 2, biomes: Biomes.defaults() });
    const n = g.settings.resolution;
    const a = g.get(0, 0)!, b = g.get(1, 0)!;
    for (let j = 0; j <= n; j++) expect(a.heights[j * (n + 1) + n]).toBe(b.heights[j * (n + 1)]);
    expect(g.biomeOverrides()).toEqual([{ x0: 128, z0: 0, x1: 256, z1: 128, biome: 3 }]);
    void Heightmaps.areaOf;
  });
});

describe('layers and plants by biome', () => {
  it('a layer left out of a biome is not placed there by the rules', () => {
    const layers = [TerrainLayers.make('Grass', 'grass'), TerrainLayers.make('Sand', 'sand')];
    const biomes = Biomes.defaults();
    biomes.biomes[0].layers = [0, 1];
    biomes.biomes[1].layers = [0];
    const masks = Biomes.packLayers(biomes, layers.length);
    expect(Array.from(masks.subarray(4, 8))).toEqual([1, 0, 1, 1]);
    const inLow = TerrainLayers.autoWeights(layers, 0, 10, 0, undefined, [1, 0, 0, 0], masks);
    expect(inLow[1]).toBeCloseTo(1);
    const inHills = TerrainLayers.autoWeights(layers, 0, 10, 0, undefined, [0, 1, 0, 0], masks);
    expect(inHills[1]).toBeCloseTo(0);
    expect(inHills[0]).toBeCloseTo(1);
    const between = TerrainLayers.autoWeights(layers, 0, 10, 0, undefined, [0.5, 0.5, 0, 0], masks);
    expect(between[1]).toBeCloseTo(0.5);
  });

  it('the terrain makes biome maps, reads them back and thins plants by them', () => {
    const t = terrain([[0, 0], [1, 0]]);
    t.relief = { seed: 4, biomes: Biomes.defaults() };
    t.relief.biomes!.biomes.forEach((b) => { b.trees = 0; b.grass = 0.5; });
    t.refreshBiomes();
    const c = t.grid.get(0, 0)!;
    expect(c.biomeMap!.length).toBe(BIOME_MAP_SIZE ** 2 * 4);
    const w = t.biomeWeightsAt(10, 10)!;
    expect(sum(w)).toBeCloseTo(1, 1);
    expect(t.plantDensityAt(10, 10, 'trees')).toBeCloseTo(0);
    expect(t.plantDensityAt(10, 10, 'grass')).toBeCloseTo(0.5, 1);
    const cover = Biomes.cover({ layerWeightsAt: (_x, _z, out) => out.fill(0.5), plantDensityAt: () => 0.5 }, 0, 0, new Float32Array(MAX_BIOMES), 'grass');
    expect(cover[0]).toBeCloseTo(0.25);
  });

  it('a chunk given a biome fills it and blends into the next chunk', () => {
    const t = terrain([[0, 0], [1, 0], [2, 0]]);
    t.relief = { seed: 4, biomes: { ...Biomes.defaults(), spread: 48 } };
    t.setChunkBiome(0, 0, 3);
    t.refreshBiomes();
    expect(t.biomeWeightsAt(32, 32)![3]).toBeCloseTo(1, 1);
    const v0 = t.grid.get(1, 0)!.biomeVersion;
    t.refreshBiomes();
    expect(t.grid.get(1, 0)!.biomeVersion).toBe(v0); // nothing changed, nothing made again
    t.setChunkBiome(0, 0, -1);
    t.refreshBiomes();
    expect(t.grid.get(1, 0)!.biomeVersion).toBe(v0 + 1);
  });

  it('without biomes there are no maps and plants grow as before', () => {
    const t = terrain();
    t.refreshBiomes();
    expect(t.grid.get(0, 0)!.biomeMap).toBeNull();
    expect(t.biomeWeightsAt(5, 5)).toBeNull();
    expect(t.plantDensityAt(5, 5, 'trees')).toBe(1);
  });

  it('saves the biomes and the chunks own biomes, and loads them back', async () => {
    const t = terrain([[0, 0], [1, 0]]);
    t.relief = { seed: 9, biomes: Biomes.defaults() };
    t.relief.biomes!.biomes[1].layers = [0, 2];
    t.setChunkBiome(1, 0, 2);
    const json = JSON.parse(JSON.stringify(t.toJsonObject()));
    expect(json.chunks.find((c: any) => c.cx === 1).biome).toBe(2);
    expect(json.chunks.find((c: any) => c.cx === 0).biome).toBeUndefined();
    const back = Biomes.read(json.relief.biomes)!;
    expect(back.biomes.length).toBe(4);
    expect(back.biomes[1].layers).toEqual([0, 2]);
    expect(back.biomes[0].layers).toBeUndefined();
    const u = terrain([]);
    u.fromJson(json);
    u.loadChunks(json.chunks);
    expect(u.relief!.biomes!.biomes[2].name).toBe('Mountains');
    expect(u.grid.get(1, 0)!.biome).toBe(2);
    u.refreshBiomes();
    expect(u.grid.get(1, 0)!.biomeMap).not.toBeNull();
  });
});
