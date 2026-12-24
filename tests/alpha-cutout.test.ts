/** Materials cut out by their texture's alpha, on plain and skinned meshes. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { AlphaCutout, LitMaterial, LitShader, MeshRendererBehaviour, SkinnedMeshRendererBehaviour, UnlitMaterial, UnlitShader } from '../src';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { ShaderSources } from '../src/shaders/shader-sources';
import { fakeGl } from './fake-gl';

const sync = (r: object) => (r as { syncAlphaCut(): void }).syncAlphaCut();
/** A picture's bytes from its alphas. */
const picture = (...alphas: number[]) => alphas.flatMap((a) => [255, 255, 255, a]);

describe('a material with an alpha cutoff', () => {
  it.each([MeshRendererBehaviour, SkinnedMeshRendererBehaviour])('is cut in the scene and in the shadows', (Renderer) => {
    const { gl } = fakeGl(), material = new LitMaterial(), r = new Renderer(gl);
    r.shader = new LitShader(gl, material);
    expect([r.alphaCut, r.alphaCutoutDraw]).toEqual([null, false]);
    material.alphaCutoff = 0.4;
    expect(r.alphaCut).toBeNull(); // Its texture is not there yet.
    const glTexture = {};
    material.mainTex = { glTexture } as never;
    expect(r.alphaCut).toEqual({ texture: glTexture, cutoff: 0.4 });
    expect(r.alphaCutoutDraw).toBe(true);
  });

  it('compiles the cut only while it is used', () => {
    const { gl } = fakeGl(), material = new UnlitMaterial(), r = new MeshRendererBehaviour(gl);
    r.shader = new UnlitShader(gl, material);
    sync(r);
    expect(r.shader.defines).toEqual([]);
    material.alphaCutoff = 0.5;
    sync(r); sync(r);
    expect(r.shader.defines).toEqual(['ALPHA_CUT']);
    material.alphaCutoff = 0;
    sync(r);
    expect(r.shader.defines).toEqual([]);
  });

  it('leaves alone shaders with a fragment stage of their own', () => {
    const { gl } = fakeGl(), material = new LitMaterial(), r = new MeshRendererBehaviour(gl);
    material.alphaCutoff = 0.5;
    r.shader = new LitShader(gl, material);
    r.shader.fragUri = ShaderSources.frag.graph_lit;
    sync(r);
    expect([r.shader.defines, r.alphaThreshold]).toEqual([[], 0]);
  });

  it('is saved, and older files have none', async () => {
    const material = new LitMaterial();
    material.alphaCutoff = 0.3;
    const json = JSON.parse(JSON.stringify(material.toJsonObject()));
    const back = new LitMaterial();
    await back.fromJson(json);
    expect(back.alphaCutoff).toBe(0.3);
    delete json.alphaCutoff;
    const old = new LitMaterial();
    await old.fromJson(json);
    expect(old.alphaCutoff).toBe(0);
  });

  it('is in both fragment stages and in the shadow casters', () => {
    for (const uri of [ShaderSources.frag.default_lit, ShaderSources.frag.default_unlit, ShaderSources.frag.depth_only])
      expect(EMBEDDED_SHADERS[uri]).toContain('< u_alphaCutoff) discard;');
    expect(EMBEDDED_SHADERS[ShaderSources.vertex.shadow_caster]).toContain('a_uv * u_uvScale + u_uvOffset');
  });
});

describe('Shader.setDefine', () => {
  it('compiles again what was compiled, and once more for a change made meanwhile', async () => {
    const { gl } = fakeGl(), shader = new LitShader(gl, new LitMaterial());
    const inner = shader as unknown as { _shaderProgram: object; _initialized: boolean };
    let finish: (() => void)[] = [];
    const compiled: string[][] = [];
    shader.initialize = () => {
      compiled.push([...shader.defines]);
      return new Promise((done) => finish.push(() => { inner._initialized = true; done(true); }));
    };
    shader.setDefine('A', true);
    expect(compiled).toEqual([]);
    inner._shaderProgram = {};
    shader.setDefine('A', false);
    shader.setDefine('B', true);
    expect(compiled).toEqual([[]]);
    finish[0]();
    await new Promise((r) => setTimeout(r));
    expect(compiled).toEqual([[], ['B']]);
  });
});

describe('AlphaCutout.hasHoles', () => {
  it('tells holes from solid pictures and from see-through ones', () => {
    expect(AlphaCutout.hasHoles(picture(255, 255, 0, 255))).toBe(true);
    expect(AlphaCutout.hasHoles(picture(255, 255, 255, 250))).toBe(false);
    expect(AlphaCutout.hasHoles(picture(0, 128, 128, 255))).toBe(false);
    expect(AlphaCutout.hasHoles(picture(0, 0, 0, 0))).toBe(false);
  });
});
