/** Terrain libraries of baked props: entries, where each grows, and the behaviours drawing them. */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: (_, name) => (name === 'REPEAT' ? 10497 : name === 'CLAMP_TO_EDGE' ? 33071 : 0) });
});
import {
  PROP_METRES,
  INSTANCE_FLOATS,
  InstancedMeshRendererBehaviour,
  PackedMeshData,
  Resources,
  Scene,
  SceneEntity,
  TerrainBehaviour,
  TerrainGrassBehaviour,
  TerrainGrid,
  TerrainOutcropsBehaviour,
  TerrainPebblesBehaviour,
  TerrainVegetationBehaviour,
  PropTiles,
  PropEntries,
  OutcropRocks,
  PropSets,
  PropBinFile,
  Texture,
  TextureWrapMode,
} from '../src';
import type { PropBin, PropSet } from '../src';
import { boxMesh, propBinBytes } from './prop-bin-fixture';

const half = (x: number, _z: number, out: Float32Array) => { out.fill(0); out[x < 64 ? 0 : 2] = 1; return out; };

function flat(height = 5): TerrainGrid {
  const g = new TerrainGrid();
  g.add(0, 0);
  g.get(0, 0)!.heights.fill(height);
  return g;
}

const tileOptions = { seed: 1, density: 1, water: null, shore: 0, fill: true, channel: 1, clusters: 0, smallMostly: false, tint: [0.4, 0.6] as [number, number], sinks: [0, 0] };

describe('textures of a baked prop', () => {
  const REPEAT = TextureWrapMode.REPEAT, CLAMP = TextureWrapMode.CLAMP_TO_EDGE;
  afterEach(() => vi.restoreAllMocks());

  it('end at their edges, or repeat up when the file says so', async () => {
    const wraps: unknown[] = [];
    vi.spyOn(Texture.prototype, 'load').mockImplementation(async function (this: Texture) { wraps.push([this.wrapS, this.wrapT]); return undefined as never; });
    for (const repeatsUp of [undefined, true]) {
      const bin = {
        header: { repeatsUp, textures: { albedo: { mime: 'image/png' } } },
        texture: (name: string) => (name === 'albedo' ? new Uint8Array(4) : null),
      } as unknown as PropBin;
      await PropSets.loadTexture(new Proxy({}, { get: () => () => null }) as WebGL2RenderingContext, { uri: 'x', material: {} } as PropSet, bin);
    }
    expect(wraps).toEqual([[CLAMP, CLAMP], [CLAMP, REPEAT]]);
  });
});

describe('entries', () => {
  it('are read cleaned from saved data', () => {
    const read = PropEntries.read([
      { asset: 'asset://1', weight: 2, layers: [0, 9, 'x'], size: [1, 2], heights: [0, 50], slope: 30, extra: true },
      { asset: '' }, null, { asset: 'builtin:pine', enabled: false },
    ]);
    expect(read).toEqual([
      { asset: 'asset://1', weight: 2, layers: [0], size: [1, 2], enabled: true, heights: [0, 50], slope: 30 },
      { asset: 'builtin:pine', weight: 1, layers: [], size: [0.8, 1.2], enabled: false },
    ]);
    expect(PropEntries.read('nope')).toEqual([]);
  });

  it('fit by their own layers, else the behaviour’s, and by heights and slope', () => {
    const cover = new Float32Array(8);
    cover[2] = 1;
    expect(PropEntries.fit(PropEntries.create('a', { layers: [2] }), cover, [0], 0)).toBe(1);
    expect(PropEntries.fit(PropEntries.create('a'), cover, [0], 0)).toBe(0);
    expect(PropEntries.fit(PropEntries.create('a'), cover, [2], 0)).toBe(1);
    expect(PropEntries.fit(PropEntries.create('a', { layers: [2], heights: [10, 20] }), cover, [], 0)).toBe(0);
    expect(PropEntries.fit(PropEntries.create('a', { layers: [2], slope: 20 }), cover, [], 0, 40)).toBe(0);
  });

  it('are picked by fit times weight', () => {
    const entries = [PropEntries.create('a', { weight: 1 }), PropEntries.create('b', { weight: 3 })];
    expect(PropEntries.pick([1, 1], entries, 0.2)).toBe(0);
    expect(PropEntries.pick([1, 1], entries, 0.3)).toBe(1);
    expect(PropEntries.pick([0, 1], entries, 0)).toBe(1);
    expect(PropEntries.pick([0, 0], entries, 0.5)).toBe(-1);
  });
});

describe('PropTiles.create', () => {
  it('puts each entry only on its own layers', () => {
    const g = flat();
    const entries = [PropEntries.create('a', { layers: [0] }), PropEntries.create('b', { layers: [2] })];
    const [a, b] = PropTiles.create(g, 0, 0, 128, half, entries, [], tileOptions);
    expect(a.count).toBeGreaterThan(50);
    expect(b.count).toBeGreaterThan(50);
    for (let i = 0; i < a.count; i++) expect(a.data[i * INSTANCE_FLOATS]).toBeLessThan(66);
    for (let i = 0; i < b.count; i++) expect(b.data[i * INSTANCE_FLOATS]).toBeGreaterThan(62);
  });

  it('is the same every time, and a lower density only takes some away', () => {
    const g = flat(), entries = [PropEntries.create('a', { layers: [0, 2] })];
    const one = PropTiles.create(g, 0, 0, 32, half, entries, [], tileOptions)[0];
    const again = PropTiles.create(g, 0, 0, 32, half, entries, [], tileOptions)[0];
    expect(Array.from(again.data)).toEqual(Array.from(one.data));
    const few = PropTiles.create(g, 0, 0, 32, half, entries, [], { ...tileOptions, density: 0.3 })[0];
    expect(few.count).toBeLessThan(one.count);
  });

  it('scales by the entry’s size and sinks by its prop’s footprint', () => {
    const g = flat(5), entries = [PropEntries.create('a', { layers: [0], size: [2, 2] })];
    const t = PropTiles.create(g, 0, 0, 16, half, entries, [], { ...tileOptions, sinks: [0.1] })[0];
    for (let i = 0; i < t.count; i++) {
      const k = i * INSTANCE_FLOATS, s = t.data[k + 4];
      expect(s).toBeGreaterThanOrEqual(2 * 0.6 - 1e-6);
      expect(s).toBeLessThanOrEqual(2 + 1e-6);
      expect(t.data[k + 5]).toBe(s);
      expect(t.data[k + 1]).toBeCloseTo(5 - 0.1 * s, 4);
    }
  });

  it('splits an entry’s instances by its prop’s variants', () => {
    const g = flat(), t = PropTiles.create(g, 0, 0, 32, half, [PropEntries.create('a', { layers: [0] })], [], tileOptions)[0];
    const parts = PropTiles.splitVariants(t, 3);
    expect(parts.length).toBe(3);
    expect(parts.reduce((n, p) => n + p.count, 0)).toBe(t.count);
  });
});

describe('behaviours', () => {
  it('save and load their entries', () => {
    const gl = {} as WebGL2RenderingContext;
    for (const B of [TerrainVegetationBehaviour, TerrainGrassBehaviour, TerrainPebblesBehaviour, TerrainOutcropsBehaviour]) {
      const a = new B(gl), b = new B(gl);
      a.entries = [PropEntries.create('asset://3', { layers: [1], weight: 2 }), PropEntries.create('builtin:pine', { enabled: false })];
      b.fromJson(JSON.parse(JSON.stringify(a.toJsonObject())));
      expect(b.entries).toEqual(a.entries);
    }
  });

  describe('trees from a library', () => {
    afterEach(() => Resources.setLoader(null));

    it('draw each prop entry where its layers are, sharing the prop’s meshes', async () => {
      const bytes = propBinBytes({ header: { category: 'tree', footprint: { height: 8, radius: 2, trunk: 0.3, sink: 0.2 }, lod: [40] },
        meshes: [{ variant: 0, lod: 0, mesh: boxMesh(2, 8) }, { variant: 0, lod: 1, mesh: boxMesh(2, 8) }] });
      Resources.setLoader({ loadText: async () => '', loadImage: async () => { throw new Error('none'); }, loadBinary: async () => bytes.slice().buffer });
      const scene = new Scene();
      const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
      const t = new TerrainBehaviour(gl);
      t.createShader = () => new Proxy({}, { get: () => () => true }) as any;
      t.grid.add(0, 0);
      const e = new SceneEntity('Terrain');
      e.addBehaviour(t);
      const v = new TerrainVegetationBehaviour(gl);
      v.entries = [PropEntries.create('asset://oak', { layers: [0], size: [1, 1] })];
      v.density = 1;
      v.woods = 0;
      e.addBehaviour(v);
      scene.addEntity(e);
      v.refresh();
      // Nothing drawn while the prop loads, then the chunk is built again with it.
      await v.whenLoaded();
      v.refresh();
      expect(v.count).toBeGreaterThan(10);
      // One look, drawn by a batch per level of detail, for the view and for the shadows.
      const batches = (v as any).field.batches as InstancedMeshRendererBehaviour[];
      expect(batches.length).toBe(4);
      for (const b of batches) expect(b.mesh.meshData).toBeInstanceOf(PackedMeshData);
      expect(batches.every((b) => b.prop)).toBe(true);
      // Pushed out of a trunk by its prop's footprint.
      const it0 = v.itemsOf(0, 0)[0];
      expect(v.grown[it0.species]).toMatchObject({ prop: 'asset://oak', trunk: 0.3 });
      const p = new Float32Array([it0.x + 0.1, 0, it0.z]);
      expect(v.pushOut(p as any, 0.2)).toBe(true);
    });
  });

  describe('grass from a library', () => {
    async function grown(header: object) {
      const bytes = propBinBytes({ header: { category: 'grass', wind: 'grass', doubleSided: true, lod: [20], ...header } });
      Resources.setLoader({ loadText: async () => '', loadImage: async () => { throw new Error('none'); }, loadBinary: async () => bytes.slice().buffer });
      const scene = new Scene();
      const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
      const t = new TerrainBehaviour(gl);
      t.createShader = () => new Proxy({}, { get: () => () => true }) as any;
      t.grid.add(0, 0);
      const e = new SceneEntity('Terrain');
      e.addBehaviour(t);
      const g = new TerrainGrassBehaviour(gl);
      g.entries = [PropEntries.create('asset://tuft', { layers: [0], size: [1, 1] })];
      g.center = new Float32Array([8, 0, 8]) as any;
      g.perFrame = 100;
      e.addBehaviour(g);
      scene.addEntity(e);
      g.refresh();
      await (g as any).library.ready(['asset://tuft']);
      g.refresh();
      Resources.setLoader(null);
      const parts = [...(g as any).tufts.tiles.values()].flatMap((tile: any) => tile.parts);
      expect(parts.length).toBeGreaterThan(0);
      expect(g.drawn).toBeGreaterThan(0);
      return { g, parts };
    }

    it('draws props with their wind, near the centre', async () => {
      const { g, parts } = await grown({});
      for (const p of parts) {
        expect(p.draw).toBeDefined();
        expect(p.draw.renderer.wind).toEqual(g.wind);
        expect(p.draw.renderer.enableCullFace).toBe(false);
      }
    }, 20_000);

    it('draws those that tell their height as blades, as tall as they say', async () => {
      const { g, parts } = await grown({ metres: 0.3, tint: [0.5, 0.4, 0.1] });
      for (const p of parts) {
        expect(p.levels.map((l: any) => [l.from, l.to])).toEqual([[0, 20], [20, Infinity]]);
        for (const r of p.batches) {
          if (!r) continue;
          expect(r.prop).toBe(true);
          expect(r.blades.edge).toEqual([42, 60]);
          expect(r.wind).toEqual(g.wind);
          expect(r.enableCullFace).toBe(false);
        }
      }
      // A box 1 high: its scale is its height, more or less in patches.
      const { count, patches: [{ data }] } = parts[0], tall = Array.from({ length: count }, (_, i) => data[i * INSTANCE_FLOATS + 5]);
      expect(Math.max(...tall)).toBeLessThan(0.3 * 1.5);
      expect(Math.max(...tall)).toBeGreaterThan(0.2);
      expect((g as any).dressCarpet().material.color.r).toBeCloseTo(0.5);
    }, 20_000);
  });
});

describe('outcrops from a library', () => {
  it('give each rock to an entry its place suits, scaled to the rock', () => {
    const set = PropSets.fromBin(PropBinFile.read(propBinBytes({ header: { footprint: { height: 2, radius: 1, trunk: 0, sink: 0 } } })), 'r');
    const g = flat(0);
    const rocks = [{ variant: 0, x: 10, y: 0, z: 10, turn: 0, width: 6, height: 4 }, { variant: 1, x: 100, y: 0, z: 10, turn: 0, width: 6, height: 4 }];
    const entries = [PropEntries.create('asset://r', { layers: [0], size: [1, 1] }), PropEntries.create('builtin:outcrop', { layers: [2] })];
    const { builtin, props } = OutcropRocks.entryInstances(rocks, entries, [set, null], { grid: g, cover: half }, [], 0.4);
    expect(builtin).toEqual([rocks[1]]);
    const data = props.get('0:0')!;
    expect(data.length).toBe(INSTANCE_FLOATS);
    expect(data[4]).toBeCloseTo(6, 5);
    expect(data[1]).toBeCloseTo(-6 * 2 * 0.4, 5);
  });
});

describe('prop sizes in metres', () => {
  it('makes a prop as tall or as wide as the reference at size 1', () => {
    const set = { header: { footprint: { height: 1.5, radius: 0.25, trunk: 0, sink: 0 } } } as never;
    expect(PropEntries.unit(set, PROP_METRES.tree, 'height')).toBeCloseTo(6);
    expect(PropEntries.unit(set, PROP_METRES.stone, 'width')).toBeCloseTo(0.5);
    expect(PropEntries.unit(undefined, 9, 'height')).toBe(1);
    const e = PropEntries.create('asset://1', { size: [0.5, 2] });
    expect(PropEntries.scaled(e, 3).size).toEqual([1.5, 6]);
    expect(PropEntries.scaled(e, 1)).toBe(e);
  });
});
