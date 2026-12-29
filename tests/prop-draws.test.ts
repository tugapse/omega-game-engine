/** Drawing a baked prop: its level of detail's mesh and buffers go together. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { INSTANCE_FLOATS, PropBinFile, PropDraws, PropSets, SceneEntity } from '../src';
import { boxMesh, propBinBytes } from './prop-bin-fixture';
import { fakeGl } from './fake-gl';

describe('PropDraws.setLod', () => {
  it('points at the new mesh’s buffers while the shader is still compiling', () => {
    const { gl } = fakeGl();
    const bytes = propBinBytes({ meshes: [{ variant: 0, lod: 0, mesh: boxMesh(1) }, { variant: 0, lod: 1, mesh: boxMesh(2) }] });
    const set = PropSets.fromBin(PropBinFile.read(bytes), 'asset://tree');
    const draw = PropDraws.create(gl, new SceneEntity('Terrain'), set, 0, new Float32Array(INSTANCE_FLOATS), 1, { name: 'p', wind: null, shadows: false, lod: 0 });
    const shader = draw.renderer.shader!;
    const near = draw.renderer.gpuMesh.buffers.position;
    expect(near).toBeTruthy();
    expect(shader.initialized).toBe(false);

    expect(PropDraws.setLod(gl, draw, 100)).toBe(true);
    expect(draw.lod).toBe(1);
    expect(draw.renderer.gpuMesh.buffers.position).toBeTruthy();
    expect(draw.renderer.gpuMesh.buffers.position).not.toBe(near);

    expect(PropDraws.setLod(gl, draw, 0)).toBe(true);
    expect(draw.renderer.gpuMesh.buffers.position).toBe(near);
  });
});
