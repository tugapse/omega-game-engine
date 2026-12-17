/** Heights outside the terrain's range survive saving and exporting. */
import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Heightmaps, TerrainBehaviour, TerrainGrid, TerrainSettings } from '../src';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
const settings = (): TerrainSettings => ({ resolution: 8, size: 16, heightRange: [-64, 192], splatResolution: 8 });
const terrain = (s = settings()) => {
  const t = new TerrainBehaviour(gl, s);
  t.grid.add(0, 0);
  t.grid.add(1, 0);
  return t;
};
const reload = (json: any) => {
  const t = new TerrainBehaviour(gl, settings());
  t.fromJson(JSON.parse(JSON.stringify(json)));
  t.loadChunks((t as any).pending);
  return t;
};

describe('the height range', () => {
  it('widens when saving, so high and low ground comes back', () => {
    const t = terrain();
    t.grid.get(0, 0)!.heights[10] = 220.4;
    t.grid.get(1, 0)!.heights[20] = -80.5;
    const json = t.toJsonObject() as any;
    expect(json.settings.heightRange).toEqual([-81, 221]);
    const back = reload(json);
    expect(back.grid.get(0, 0)!.heights[10]).toBeCloseTo(220.4, 1);
    expect(back.grid.get(1, 0)!.heights[20]).toBeCloseTo(-80.5, 1);
    expect(back.grid.get(0, 0)!.heights[0]).toBeCloseTo(0, 1);
  });

  it('stays as it is while the ground fits, and over many saves', () => {
    const t = terrain();
    t.grid.get(0, 0)!.heights.fill(192);
    expect((t.toJsonObject() as any).settings.heightRange).toEqual([-64, 192]);
    const odd = terrain({ ...settings(), heightRange: [0.1, 100.3] });
    for (const c of odd.grid.all()) c.heights.fill(100.3);
    let last = odd;
    for (let i = 0; i < 4; i++) last = reload(last.toJsonObject());
    expect(last.settings.heightRange).toEqual([0.1, 100.3]);
    expect(last.grid.get(0, 0)!.heights[0]).toBeCloseTo(100.3, 2);
  });

  it('holds everything in an exported heightmap', () => {
    const grid = new TerrainGrid(settings());
    grid.add(0, 0).heights[5] = 300;
    const map = Heightmaps.fromTerrain(grid)!;
    const other = new TerrainGrid({ ...grid.settings });
    other.add(0, 0);
    Heightmaps.toTerrain(other, map);
    expect(other.get(0, 0)!.heights[5]).toBeCloseTo(300, 1);
  });
});
