/** Baked props read into meshes ready to draw, and loaded through Resources. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { PackedMeshData, PropBinError, propLodAt, propMesh, propSetFromBin, readPropBin, ResourceManager } from '../src';
import { boxMesh, propBinBytes } from './prop-bin-fixture';
import { fakeGl } from './fake-gl';

describe('PropSet', () => {
  it('turns every variant and level into a packed mesh viewing the file', () => {
    const bytes = propBinBytes({ meshes: [
      { variant: 0, lod: 0, mesh: boxMesh(1, 2) }, { variant: 0, lod: 1, mesh: boxMesh(1, 1) }, { variant: 1, lod: 0, mesh: boxMesh(2, 2) },
    ] });
    const set = propSetFromBin(readPropBin(bytes), 'asset://7');
    expect(set.lods.length).toBe(2);
    const m = propMesh(set, 0, 0)!;
    expect(m).toBeInstanceOf(PackedMeshData);
    expect(m.vertexCount).toBe(8);
    expect(m.indexCount).toBe(36);
    expect(m.packedVertices.buffer).toBe(bytes.buffer);
    expect(m.localSphere.center[1]).toBeCloseTo(1, 5);
    // Variant 1 has no level 1: its level 0 stands in.
    expect(propMesh(set, 1, 1)).toBe(propMesh(set, 1, 0));
    expect(propMesh(set, 3, 0)).toBe(propMesh(set, 1, 0));
    expect(set.material.mainTex).toBeFalsy();
  });

  it('picks the level of detail by distance', () => {
    expect(propLodAt({ lod: [30, 80], levels: 3 }, 10)).toBe(0);
    expect(propLodAt({ lod: [30, 80], levels: 3 }, 30)).toBe(1);
    expect(propLodAt({ lod: [30, 80], levels: 3 }, 200)).toBe(2);
    expect(propLodAt({ lod: [30, 80], levels: 2 }, 200)).toBe(1);
  });

  it('keeps the header numbers (alpha cutoff defaults to 0 in older files)', () => {
    const set = propSetFromBin(readPropBin(propBinBytes({ header: { category: 'tree', alphaCutoff: 0.5, wind: 'tree' } })), 'x');
    expect(set.header.category).toBe('tree');
    expect(set.header.alphaCutoff).toBe(0.5);
    expect(set.header.wind).toBe('tree');
  });

  it('refuses bytes that are not a baked prop', () => {
    expect(() => readPropBin(new Uint8Array(40))).toThrow(PropBinError);
  });
});

describe('Resources.getProp', () => {
  it('loads a .prop.bin through the loader once and shares it', async () => {
    const bytes = propBinBytes();
    const loadBinary = vi.fn(async () => bytes.buffer.slice(0));
    const manager = new ResourceManager(fakeGl().gl, { loadText: async () => '', loadImage: async () => { throw new Error('no'); }, loadBinary });
    const [a, b] = await Promise.all([manager.getProp('asset://9'), manager.getProp('asset://9')]);
    expect(a).toBe(b);
    expect(loadBinary).toHaveBeenCalledTimes(1);
    expect(propMesh(a, 0, 1)!.indexCount).toBe(36);
    expect(manager.stats().props.entries).toBe(1);
  });
});
