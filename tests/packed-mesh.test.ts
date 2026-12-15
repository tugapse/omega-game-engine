/** Packed meshes (typed arrays) and GPU buffers shared between renderers. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { ColorMaterial, MeshData, PackedMeshData, PROP_VERTEX_LAYOUT, Shader } from '../src';
import { localBoundingSphere } from '../src/core/render/culling';
import { hasSharedBuffers } from '../src/core/render/mesh-buffers';
import { fakeGl } from './fake-gl';

/** A quad of 4 props vertices, 2 m wide and 1 m tall. */
function quad(): PackedMeshData {
  const v = new Float32Array(4 * 12);
  [[-1, 0, 0], [1, 0, 0], [1, 1, 0], [-1, 1, 0]].forEach((p, i) => v.set([...p, 0, 0, 1, i & 1, i >> 1, 0.5, 0, 0, 1], i * 12));
  return PackedMeshData.fromInterleaved(v, new Uint16Array([0, 1, 2, 0, 2, 3]));
}

describe('PackedMeshData', () => {
  it('keeps the typed arrays and counts from them', () => {
    const m = quad();
    expect(m.vertexCount).toBe(4);
    expect(m.indexCount).toBe(6);
    expect(m.vertices).toEqual([]);
    expect(m.sharesBuffers).toBe(true);
    expect(m.layout).toBe(PROP_VERTEX_LAYOUT);
  });

  it('has a bounding sphere for culling without vec3 vertices', () => {
    const s = localBoundingSphere(quad())!;
    expect(Array.from(s.center)).toEqual([0, 0.5, 0]);
    expect(s.radius).toBeCloseTo(Math.hypot(1, 0.5), 5);
  });

  it('a plain mesh still counts its index array', () => {
    expect(new MeshData([], [], [], [0, 1, 2]).indexCount).toBe(3);
  });
});

describe('shared buffers', () => {
  it('uploads a packed mesh once for every shader that draws it', () => {
    const f = fakeGl(), m = quad();
    const a = new Shader(f.gl, new ColorMaterial()), b = new Shader(f.gl, new ColorMaterial());
    a.initBuffers(f.gl, m);
    b.initBuffers(f.gl, m);
    expect(f.uploads).toEqual([{ target: 34962, bytes: 4 * 12 * 4 }, { target: 34963, bytes: 12 }]);
    expect(a.buffers.position).toBe(b.buffers.position);
    expect(a.indexType).toBe(5123);
    expect(hasSharedBuffers(f.gl, m)).toBe(true);
  });

  it('destroying a shader leaves the shared buffers to the others', () => {
    const f = fakeGl(), m = quad(), a = new Shader(f.gl, new ColorMaterial());
    a.initBuffers(f.gl, m);
    a.destroy();
    expect(f.deleted).toEqual([]);
  });

  it('binds interleaved attributes with their stride and offsets', () => {
    const f = fakeGl(), a = new Shader(f.gl, new ColorMaterial());
    a.initBuffers(f.gl, quad());
    a._shaderProgram = {} as WebGLProgram;
    a.bindBuffers();
    expect(f.pointers).toEqual([
      { location: 0, size: 3, stride: 48, offset: 0 },
      { location: 1, size: 3, stride: 48, offset: 12 },
      { location: 2, size: 2, stride: 48, offset: 24 },
      { location: 3, size: 4, stride: 48, offset: 32 },
    ]);
  });

  it('shares a plain mesh marked sharesBuffers, and not one that is not', () => {
    const f = fakeGl(), m = new MeshData([[0, 0, 0], [1, 0, 0], [0, 1, 0]], [], [[0, 0], [1, 0], [0, 1]], [0, 1, 2]);
    const a = new Shader(f.gl, new ColorMaterial()), b = new Shader(f.gl, new ColorMaterial());
    a.initBuffers(f.gl, m);
    b.initBuffers(f.gl, m);
    expect(a.buffers.position).not.toBe(b.buffers.position);
    m.sharesBuffers = true;
    const c = new Shader(f.gl, new ColorMaterial()), d = new Shader(f.gl, new ColorMaterial());
    c.initBuffers(f.gl, m);
    const before = f.uploads.length;
    d.initBuffers(f.gl, m);
    expect(f.uploads.length).toBe(before);
    expect(c.buffers.position).toBe(d.buffers.position);
  });
});
