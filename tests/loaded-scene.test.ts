/** What a scene needs to be drawn after it is loaded, and what loading must not take from the one on screen. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { CameraUBO, DependencyManager, Scene, SceneManager } from '../src';
import { mat4 } from 'gl-matrix';

/** A context that only remembers which buffer each block reads. */
function contextWithBlocks() {
  const blocks = new Map<number, object>();
  const known: Record<string, unknown> = {
    createBuffer: () => ({}),
    createTexture: () => ({}),
    createFramebuffer: () => ({}),
    bindBufferBase: (_target: number, point: number, buffer: object) => blocks.set(point, buffer),
    checkFramebufferStatus: () => 0,
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getExtension: () => null,
    getParameter: () => 0,
  };
  const gl = new Proxy(known, { get: (own, name: string) => own[name] ?? (/^[A-Z0-9_]+$/.test(name) ? 0 : () => null) });
  return { gl: gl as unknown as WebGL2RenderingContext, blocks };
}

describe('loading a scene', () => {
  it('leaves the camera of the scene on screen in use, from its next frame on', () => {
    const { gl, blocks } = contextWithBlocks();
    const shown = new CameraUBO(gl);
    const inUse = blocks.get(shown.BINDING_POINT);
    new CameraUBO(gl); // a scene getting ready
    expect(blocks.get(shown.BINDING_POINT)).not.toBe(inUse);
    shown.update(mat4.create(), mat4.create());
    expect(blocks.get(shown.BINDING_POINT)).toBe(inUse);
  });

  it('gives the context to the pipeline read from the file', async () => {
    new DependencyManager().registerDependencies();
    const { gl } = contextWithBlocks();
    const saved = JSON.parse(JSON.stringify(new Scene().toJsonObject()));
    const loaded = await SceneManager.loadScene(gl, saved);
    expect(loaded.renderPipeline.shadowMap).toBeDefined();
    expect((loaded.renderPipeline as any)._gl).toBe(gl);
  });
});
