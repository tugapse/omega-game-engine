/** Grass made of blades: its levels of detail, its slope, the colour of its ground and the tiles around the camera. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { BLADE_LEVELS, DEFAULT_TUFT, GRASS_PRESETS, GrassBlades, GroundTextures, INSTANCE_FLOATS, Instancing, Scene, SceneEntity, TerrainGrassBehaviour, TerrainGrid, TerrainMaterial } from '../src';
import { KindGroups } from '../src/terrain/grass/kind-groups';
import { GrassField, GrassFieldView, GrassPart } from '../src/terrain/grass/grass-field';
import { BladeBatches, BladePatch } from '../src/terrain/grass/blade-batches';
import type { GrassHost, GrassLevel, TuftLook } from '../src/terrain/grass/grass-parts';
import { GrassPatches } from '../src/terrain/grass/grass-patches';
import { GrassSlope } from '../src/terrain/grass/grass-slope';
import { GroundTint } from '../src/terrain/grass/ground-tint';

const tuft = { ...DEFAULT_TUFT, blades: 10, segments: 4 };
const width = (m: { vertices: ArrayLike<number>[] }) => Math.max(...m.vertices.slice(0, -1).map((v, i) => Math.hypot(v[0] - m.vertices[i + 1][0], v[2] - m.vertices[i + 1][2])).filter((_, i) => i === 0));

describe('the levels of a tuft', () => {
  const levels = BLADE_LEVELS.map((l) => GrassBlades.tuft(tuft, 0.03, l));

  it('get lighter, with fewer and wider blades', () => {
    const triangles = levels.map((m) => m.indices.length / 3);
    expect(triangles[0]).toBeGreaterThan(triangles[1] * 1.5);
    expect(triangles[1]).toBeGreaterThan(triangles[2] * 2);
    expect(width(levels[2])).toBeGreaterThan(width(levels[0]) * 2);
  });

  it('go from the foot to the tip, on every blade', () => {
    for (const m of levels) {
      m.uvs.forEach((uv, i) => { if (uv[1] === 0) expect(m.vertices[i][1]).toBe(0); });
      expect(new Set(m.uvs.map((uv) => Math.floor(uv[0]))).size).toBe(m.uvs.filter((uv) => uv[1] === 1).length);
    }
  });
});

describe('the share of the tufts', () => {
  it('is all in front of the camera and fewer further away, none past the edge', () => {
    const at = [0, 5, 15, 30, 59].map((d) => GrassBlades.share(d, 60));
    expect(at.slice(0, 2)).toEqual([1, 1]);
    expect(at[2]).toBeGreaterThan(at[3]);
    expect(at[3]).toBeLessThan(0.45);
    expect(at[4]).toBeGreaterThan(0.15);
    expect(GrassBlades.share(60, 60)).toBe(0);
  });
});

describe('the slope of a tuft', () => {
  it('is packed in one float', () => {
    const data = new Float32Array(1);
    for (const [x, z] of [[0, 0], [0.5, -0.25], [-1.5, 1.9], [9, -9]]) {
      data[0] = GrassSlope.pack(x, z);
      const [a, b] = GrassSlope.unpack(data[0]);
      expect(a).toBeCloseTo(Math.max(-1.99, Math.min(1.99, x)), 2);
      expect(b).toBeCloseTo(Math.max(-1.99, Math.min(1.99, z)), 2);
    }
  });

  it('is that of its ground', () => {
    const grid = new TerrainGrid(), chunk = grid.add(0, 0), n = Math.sqrt(chunk.heights.length);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) chunk.heights[j * n + i] = (i / (n - 1)) * chunk.size * 0.5;
    const data = new Float32Array(INSTANCE_FLOATS);
    Instancing.pack(data, 0, 20, 10, 20);
    GrassSlope.write(grid, data, 1);
    const [x, z] = GrassSlope.unpack(data[7]);
    expect(x).toBeCloseTo(0.5, 1);
    expect(z).toBeCloseTo(0, 1);
  });

  it('patches change the height within bounds', () => {
    const data = new Float32Array(400 * INSTANCE_FLOATS);
    for (let i = 0; i < 400; i++) Instancing.pack(data, i, i * 1.7, 0, i * 0.9);
    GrassPatches.write(data, 400, 1);
    const heights = Array.from({ length: 400 }, (_, i) => data[i * INSTANCE_FLOATS + 5]);
    expect(Math.min(...heights)).toBeGreaterThan(0.5);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.2);
  });
});

describe('the ground of grass', () => {
  it('has its mean colour, tinted, and mixes by weight', () => {
    const m = new TerrainMaterial(), plain = m.groundColor(0);
    expect(plain[1]).toBeGreaterThan(plain[0]);
    expect(plain[0]).toBeGreaterThan(plain[2]);
    m.layers[0].tint = [2, 1, 1];
    expect(m.groundColor(0)[0]).toBeCloseTo(plain[0] * 2, 5);
    expect(GroundTint.mix([[1, 0, 0], [0, 1, 0]], [1, 3])).toEqual([0.25, 0.75, 0]);
    expect(GroundTint.mix([[1, 0, 0]], [0])).toBeNull();
  });

  it('its texture has lighter blades over darker ones', () => {
    const t = GroundTextures.create('grass', 128);
    const by = (low: boolean) => { let n = 0, sum = 0; for (let i = 0; i < t.albedo.length; i += 4) if (t.albedo[i + 3] < 120 === low) { n++; sum += t.albedo[i + 1]; } return sum / n; };
    expect(by(false)).toBeGreaterThan(by(true) + 15);
  });
});

describe('the tiles of grass', () => {
  const grid = new TerrainGrid();
  grid.add(0, 0);
  const dropped = vi.fn();
  const view = (o: Partial<GrassFieldView> = {}): GrassFieldView => ({
    terrain: { grid } as never, x: 60, z: 60, above: 1, radius: 20, size: 10, perFrame: 100, hold: false, key: 'a', share: () => 1,
    make: () => [{ drawn: 1, place: () => {}, drop: dropped } as GrassPart], ...o,
  });

  it('are made near the camera, a few a frame, and dropped behind it', () => {
    const field = new GrassField();
    expect(field.refresh(view({ perFrame: 3 }))).toBe(3);
    field.refresh(view());
    const all = field.drawn;
    expect(all).toBeGreaterThan(10);
    expect(field.refresh(view())).toBe(0);
    expect(field.refresh(view({ key: 'b', hold: true }))).toBe(0);
    expect(field.refresh(view({ key: 'b' }))).toBe(all);
    dropped.mockClear();
    field.refresh(view({ key: 'b', above: 30 }));
    expect(field.drawn).toBe(0);
    expect(dropped).toHaveBeenCalledTimes(all);
  });
});

describe('kinds of grass on layers of their own', () => {
  it('are planted apart from the ones that share the grass’s', () => {
    const meadow = {}, dry = { layers: [] }, moss = { layers: [2, 0] }, lawn = { layers: [1] };
    expect(KindGroups.of([meadow, lawn, dry, moss], [0, 2])).toEqual([
      { layers: [0, 2], kinds: [meadow, dry, moss] },
      { layers: [1], kinds: [lawn] },
    ]);
  });
});

describe('grass saved before blades', () => {
  const gl = {} as WebGL2RenderingContext;

  it('opens as it was: no carpet, its own kinds', () => {
    const old = new TerrainGrassBehaviour(gl);
    old.fromJson({ density: 2.5, kinds: [{ ...GRASS_PRESETS[0], blade: undefined }] } as never);
    expect(old.carpet).toBe(0);
    expect(old.density).toBe(2.5);
    expect(old.kinds[0].blade).toBeUndefined();
  });

  it('new grass keeps its carpet and blades', () => {
    const grass = new TerrainGrassBehaviour(gl), back = new TerrainGrassBehaviour(gl);
    grass.carpet = 0.4;
    back.fromJson(JSON.parse(JSON.stringify(grass.toJsonObject())));
    expect(back.carpet).toBe(0.4);
    expect(back.kinds).toEqual(grass.kinds);
  });
});

describe('the batches of blades', () => {
  const setup = () => {
    const scene = new Scene(), parent = new SceneEntity('Terrain'), batches = new BladeBatches();
    scene.addEntity(parent);
    const host = { gl: new Proxy({}, { get: () => () => null }), parent, wind: [1, 0, 0, 1], batches } as unknown as GrassHost;
    const level: GrassLevel = { mesh: GrassBlades.tuft(tuft, 0.03, BLADE_LEVELS[0]), from: 0, to: 20 };
    const look: TuftLook = { source: {}, dry: 0, wear: () => {} };
    return { scene, batches, host, level, look, add: (p: BladePatch, l = look) => batches.add(host, level, l, [40, 60], p) };
  };
  const patch = (x: number, count = 2, green = 0.5): BladePatch => {
    const data = new Float32Array(count * INSTANCE_FLOATS);
    for (let i = 0; i < count; i++) Instancing.pack(data, i, x, 0, i);
    return { data, count, bounds: { center: new Float32Array([x, 0, 0]) as never, radius: 2 }, ground: [0, green, 0, 0] };
  };
  // Six planes that everything within 50 m of the middle is inside of.
  const planes = new Float32Array([1, 0, 0, 50, -1, 0, 0, 50, 0, 1, 0, 50, 0, -1, 0, 50, 0, 0, 1, 50, 0, 0, -1, 50]);
  const eye = new Float32Array([0, 0, 0]) as never;

  it('are one for each look, and gone with their last tile', () => {
    const { scene, batches, add, look } = setup(), before = scene.objects.length, a = patch(0), b = patch(10);
    const batch = add(a);
    expect(add(b)).toBe(batch);
    expect(add(patch(5), { ...look, source: {} })).not.toBe(batch);
    expect(batches.size).toBe(2);
    batches.remove(batch, a);
    expect(batches.size).toBe(2);
    batches.remove(batch, b);
    expect(batches.size).toBe(1);
    expect(scene.objects.length).toBe(before + 1);
  });

  it('draw the tiles in sight, the nearest first, each with its ground', () => {
    const { add } = setup(), batch = add(patch(30, 2, 0.3)), set = vi.spyOn(batch, 'setInstances');
    for (const p of [patch(4, 1, 0.7), patch(200), patch(10, 0)]) add(p);
    batch.prepareView(planes, eye);
    const [data, count] = set.mock.calls[0];
    expect(count).toBe(3);
    expect([data[0], data[12], data[24]]).toEqual([4, 30, 30]);
    expect([data[9], data[21], data[33]].map((v) => +v.toFixed(2))).toEqual([0.7, 0.3, 0.3]);
  });

  it('copy nothing until what they draw changes', () => {
    const { add } = setup(), p = patch(4), batch = add(p), set = vi.spyOn(batch, 'setInstances');
    batch.prepareView(planes, eye);
    batch.prepareView(planes, eye);
    expect(set).toHaveBeenCalledTimes(1);
    p.count = 1;
    batch.prepareView(planes, eye);
    expect(set).toHaveBeenCalledTimes(2);
  });
});
