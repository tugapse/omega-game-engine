/** A renderer's mesh on the GPU: what it frees, and that a shader can draw several. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { CubePrimitive, GpuMesh, MeshRendererBehaviour, MeshUpload, UnlitMaterial, UnlitShader } from '../src';

/** A context that counts the buffers that are alive. */
function counting() {
  const alive = new Set<object>();
  const gl = new Proxy({
    createBuffer: () => { const b = {}; alive.add(b); return b; },
    deleteBuffer: (b: object) => { if (!alive.delete(b)) throw new Error('deleted twice, or never made'); },
  } as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : /^[A-Z_0-9]+$/.test(k) ? 0 : () => null) });
  return { gl: gl as unknown as WebGL2RenderingContext, alive };
}

describe('GpuMesh', () => {
  it('frees the mesh before when it is filled again, and all when destroyed', () => {
    const { gl, alive } = counting(), mesh = new GpuMesh(gl);
    mesh.fill(new CubePrimitive(1));
    const one = alive.size;
    for (let i = 0; i < 5; i++) mesh.fill(new CubePrimitive(1));
    expect(alive.size).toBe(one);
    mesh.destroy();
    expect([alive.size, mesh.ready]).toEqual([0, false]);
    mesh.fill(new CubePrimitive(1));
    expect(mesh.ready).toBe(true);
  });

  it('keeps the buffers the next ones have too', () => {
    const { gl, alive } = counting(), mesh = new GpuMesh(gl), kept = gl.createBuffer(), gone = gl.createBuffer();
    mesh.use({ ...MeshUpload.none(), position: kept, indices: gone });
    mesh.use({ ...MeshUpload.none(), position: kept });
    expect([...alive]).toEqual([kept]);
  });
});

describe('A renderer', () => {
  const make = (gl: WebGL2RenderingContext, shader: UnlitShader, size: number) => {
    const r = new MeshRendererBehaviour(gl);
    r.shader = shader;
    r.mesh.meshData = new CubePrimitive(size);
    r.initialize();
    return r;
  };

  it('has its own mesh, also when it shares its shader', () => {
    const { gl } = counting(), shader = new UnlitShader(gl, new UnlitMaterial());
    vi.spyOn(shader, 'initialize').mockResolvedValue(true);
    const a = make(gl, shader, 1), b = make(gl, shader, 2);
    expect(a.gpuMesh.buffers.position).not.toBe(b.gpuMesh.buffers.position);
  });

  it('frees its mesh when it goes', () => {
    const { gl, alive } = counting(), shader = new UnlitShader(gl, new UnlitMaterial());
    vi.spyOn(shader, 'initialize').mockResolvedValue(true);
    const r = make(gl, shader, 1);
    r.useMeshData(new CubePrimitive(3));
    expect(alive.size).toBeGreaterThan(0);
    r.destroy();
    expect(alive.size).toBe(0);
  });
});
