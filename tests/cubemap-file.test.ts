import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import { CUBEMAP_SIDES, CubemapFile, CubemapSideInfo, FileCubemap, GraphMaterial, graphTextureUnits } from '../src';

type V = readonly number[];
const cross = (a: V, b: V) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!].map((n) => n + 0);
const side = (id: string) => CUBEMAP_SIDES.find((s) => s.id === id)!;
/** Where a point of a side's image is, across and up from -1 to 1. */
const at = (s: CubemapSideInfo, x: number, y: number) => s.forward.map((f, i) => f + x * s.right[i]! + y * s.up[i]! + 0);

describe('cubemap sides', () => {
  it('each looks along its own axis, with its image the right way round from inside', () => {
    const letters = ['X', 'Y', 'Z'];
    for (const s of CUBEMAP_SIDES) {
      const along = s.forward.findIndex((n) => n);
      expect(s.axis).toBe((s.forward[along]! > 0 ? '+' : '-') + letters[along]);
      expect(cross(s.forward, s.up)).toEqual([...s.right].map((n) => n + 0));
    }
    expect(new Set(CUBEMAP_SIDES.map((s) => s.face)).size).toBe(6);
  });

  it('the edges of a usual set of six images meet', () => {
    const around = ['front', 'right', 'back', 'left'].map(side);
    around.forEach((s, i) => expect(at(s, 1, 0.5)).toEqual(at(around[(i + 1) % 4]!, -1, 0.5)));
    expect(at(side('front'), 0.5, 1)).toEqual(at(side('top'), 0.5, -1));
    expect(at(side('front'), 0.5, -1)).toEqual(at(side('bottom'), 0.5, 1));
  });
});

describe('CubemapFile', () => {
  it('keeps the images it knows, by side', () => {
    const text = CubemapFile.write({ front: 'asset://1', top: 'asset://2', bottom: '' });
    expect(CubemapFile.read(text)).toEqual({ front: 'asset://1', top: 'asset://2' });
    expect(CubemapFile.is(new TextEncoder().encode(text))).toBe(true);
  });

  it('refuses other files and newer ones', () => {
    expect(() => CubemapFile.read('{}')).toThrow(/Not a cubemap/);
    expect(() => CubemapFile.read('{"format":"omega.cubemap","version":2}')).toThrow(/newer/);
    expect(CubemapFile.is(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
  });

  it('makes every face as large as the largest image', () => {
    expect(FileCubemap.sizeFor([null, { width: 64, height: 32 }, { width: 512, height: 512 }])).toBe(512);
    expect(FileCubemap.sizeFor([null])).toBe(1);
  });
});

describe('cubemaps in shader graphs', () => {
  it('share the units of the textures, and are saved by the material as files', async () => {
    const units = graphTextureUnits([
      { name: 'Map', uniform: 'p_map', type: 'texture', default: '' }, { name: 'Sky', uniform: 'p_sky', type: 'cubemap', default: '' },
    ]);
    expect([...units.keys()]).toEqual(['p_map', 'p_sky']);
    expect(units.get('p_map')).not.toBe(units.get('p_sky'));
    const material = new GraphMaterial();
    material.cubemaps['Sky'] = 'asset://7';
    const copy = new GraphMaterial();
    await copy.fromJson(JSON.parse(JSON.stringify(material.toJsonObject())));
    expect(copy.cubemaps).toEqual({ Sky: 'asset://7' });
  });
});
