/** What a frame drew, by kind. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { InstancedMeshRendererBehaviour, Instancing, INSTANCE_FLOATS, Mesh, MeshData, MeshRendererBehaviour, RenderStats, RendererBehaviour, SceneEntity } from '../src';

const mesh = () => Object.assign(new Mesh(), { meshData: new MeshData([] as any, [] as any, [] as any, [0, 1, 2, 0, 2, 3]) });
const entity = (r: RendererBehaviour) => { const e = new SceneEntity('e'); r.initialize = () => true; e.addBehaviour(r); return e; };

describe('RenderStats', () => {
  it('counts each kind, instances and all, and nothing for what draws nothing', () => {
    const gl = { createBuffer: () => ({}), bindBuffer: () => {}, bufferData: () => {} } as any;
    const one = new MeshRendererBehaviour(gl), many = new InstancedMeshRendererBehaviour(gl), none = new InstancedMeshRendererBehaviour(gl);
    for (const r of [one, many, none]) r.mesh = mesh();
    many.statsGroup = none.statsGroup = 'plants';
    const data = new Float32Array(5 * INSTANCE_FLOATS);
    for (let i = 0; i < 5; i++) Instancing.pack(data, i, i, 0, 0);
    many.setInstances(data);
    const stats = new RenderStats();
    stats.addEntities([one, many, none].map(entity));
    stats.add('shadows', 3, 9);
    expect(stats.groups).toEqual([{ name: 'plants', draws: 1, triangles: 10 }, { name: 'shadows', draws: 3, triangles: 9 }, { name: 'objects', draws: 1, triangles: 2 }]);
    expect(stats.total).toEqual({ draws: 5, triangles: 21 });
    stats.reset();
    expect(stats.total).toEqual({ draws: 0, triangles: 0 });
  });
});
