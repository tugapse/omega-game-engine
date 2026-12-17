import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { TerrainGrid, TerrainErosionBehaviour, RuledErosion } from '../src';

const gl = {} as WebGL2RenderingContext;

/** A 2×1 grid of 64 m chunks with a bumpy ridge along z. */
function ridge(): TerrainGrid {
  const g = new TerrainGrid({ resolution: 32, size: 64, heightRange: [-64, 192], splatResolution: 16 });
  for (const cx of [0, 1]) {
    const c = g.add(cx, 0);
    for (let j = 0; j <= 32; j++) for (let i = 0; i <= 32; i++) {
      const x = cx * 64 + i * 2, z = j * 2;
      c.heights[j * 33 + i] = Math.max(0, 30 - Math.abs(x - 64) * 0.9) + Math.sin(x * 0.3) * Math.cos(z * 0.25) * 2;
    }
  }
  return g;
}

const maxSlope = (g: TerrainGrid) => {
  let m = 0;
  for (const c of g.all()) for (let j = 0; j <= 32; j++) for (let i = 0; i < 32; i++) m = Math.max(m, Math.abs(c.heights[j * 33 + i + 1] - c.heights[j * 33 + i]) / 2);
  return m;
};

const bordersJoined = (g: TerrainGrid) => {
  const a = g.get(0, 0)!, b = g.get(1, 0)!;
  for (let j = 0; j <= 32; j++) if (a.heights[j * 33 + 32] !== b.heights[j * 33]) return false;
  return true;
};

describe('terrain-erosion-rules', () => {
  it('thermal erosion softens slopes steeper than the talus angle', () => {
    const g = ridge();
    const before = maxSlope(g);
    RuledErosion.thermal(g, g.all(), 20, 30);
    expect(maxSlope(g)).toBeLessThan(before);
    expect(bordersJoined(g)).toBe(true);
  });

  it('erodes deterministically, keeping chunk borders joined', () => {
    const a = ridge(), b = ridge();
    expect(RuledErosion.erode({ grid: a }, { drops: 0.3, thermal: 4, seed: 3 })).toBe(true);
    RuledErosion.erode({ grid: b }, { drops: 0.3, thermal: 4, seed: 3 });
    expect(Array.from(a.get(0, 0)!.heights)).toEqual(Array.from(b.get(0, 0)!.heights));
    expect(bordersJoined(a)).toBe(true);
    expect(Array.from(a.get(0, 0)!.heights)).not.toEqual(Array.from(ridge().get(0, 0)!.heights));
  });

  it('leaves the ground alone where the rules say no', () => {
    const g = ridge();
    const before = g.get(0, 0)!.heights.slice();
    // Only above 1000 m: nowhere here.
    expect(RuledErosion.erode({ grid: g }, { heights: [1000, 2000], fade: 1 })).toBe(false);
    expect(Array.from(g.get(0, 0)!.heights)).toEqual(Array.from(before));
    expect(RuledErosion.weight({ grid: g }, { ...ruleDefaults(), slope: [80, 90], fade: 1 }, 10, 10)).toBe(0);
  });

  it('on one chunk, puts its neighbour back as it was and keeps the shared border', () => {
    const g = ridge();
    const nb = g.get(1, 0)!.heights.slice();
    RuledErosion.erode({ grid: g }, { drops: 0.5, thermal: 6 }, [g.get(0, 0)!]);
    expect(Array.from(g.get(1, 0)!.heights)).toEqual(Array.from(nb));
    expect(bordersJoined(g)).toBe(true);
  });

  it('saves and loads its rules', () => {
    const er = new TerrainErosionBehaviour(gl);
    er.rules = { ...er.rules, drops: 1.5, slope: [10, 40], layers: [2], biomes: [1] };
    er.afterGenerate = true;
    const back = new TerrainErosionBehaviour(gl);
    back.fromJson(JSON.parse(JSON.stringify(er.toJsonObject())));
    expect(back.rules.drops).toBe(1.5);
    expect(back.rules.slope).toEqual([10, 40]);
    expect(back.rules.layers).toEqual([2]);
    expect(back.rules.biomes).toEqual([1]);
    expect(back.afterGenerate).toBe(true);
  });
});

function ruleDefaults() {
  return { seed: 1, drops: 0.6, strength: 1, thermal: 6, talus: 40, slope: [0, 90] as [number, number], heights: [-10000, 10000] as [number, number], layers: [], biomes: [], fade: 4 };
}
