/** The PROP and ALPHA_CUT shader variants of instanced renderers. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { InstancedMeshRendererBehaviour } from '../src';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { ShaderSources } from '../src/shaders/shader-sources';
import { fakeGl } from './fake-gl';

/** A shader stand-in: records its defines, compiles nothing. */
function stubShader(mainTex: object | null = null) {
  return { defines: [] as string[], buffers: {}, material: { mainTex: mainTex ? { glTexture: mainTex } : undefined }, initialize() {}, initBuffers() {} };
}

describe('prop renderers', () => {
  it('compile with PROP and ALPHA_CUT when asked', () => {
    const r = new InstancedMeshRendererBehaviour(fakeGl().gl);
    r.prop = true;
    r.alphaCutoff = 0.5;
    r.wind = [1, 0, 0.2, 1];
    r.shader = stubShader() as never;
    (r as unknown as { initializeShader(): void }).initializeShader();
    expect(r.shader!.defines).toEqual(['INSTANCED', 'WIND', 'PROP', 'ALPHA_CUT']);
  });

  it('compile with PROP_NORMAL for props with a normal map only', () => {
    const r = new InstancedMeshRendererBehaviour(fakeGl().gl);
    r.propNormalMap = true;
    r.shader = stubShader() as never;
    (r as unknown as { initializeShader(): void }).initializeShader();
    expect(r.shader!.defines).toEqual(['INSTANCED']);
    r.prop = true;
    (r as unknown as { initializeShader(): void }).initializeShader();
    expect(r.shader!.defines).toEqual(['INSTANCED', 'PROP', 'PROP_NORMAL']);
  });

  it('plain instances get neither', () => {
    const r = new InstancedMeshRendererBehaviour(fakeGl().gl);
    r.shader = stubShader() as never;
    (r as unknown as { initializeShader(): void }).initializeShader();
    expect(r.shader!.defines).toEqual(['INSTANCED']);
  });

  it('give the shadow pass their texture once it is loaded', () => {
    const r = new InstancedMeshRendererBehaviour(fakeGl().gl);
    r.alphaCutoff = 0.5;
    r.shader = stubShader() as never;
    expect(r.alphaCut).toBeNull();
    const texture = {};
    r.shader = stubShader(texture) as never;
    expect(r.alphaCut).toEqual({ texture, cutoff: 0.5 });
    r.alphaCutoff = 0;
    expect(r.alphaCut).toBeNull();
  });

  it('the shaders read a_extra, the cutoff and the wind level', () => {
    const vs = EMBEDDED_SHADERS[ShaderSources.vertex.default], fs = EMBEDDED_SHADERS[ShaderSources.frag.default_lit];
    expect(vs).toContain('in vec4 a_extra;');
    expect(vs).toContain('float bend = a_extra.y;');
    expect(fs).toContain('if (sampledTexColor.a < u_alphaCutoff) discard;');
    expect(EMBEDDED_SHADERS[ShaderSources.frag.depth_only]).toContain('u_alphaCutoff');
    expect(EMBEDDED_SHADERS[ShaderSources.vertex.shadow_caster]).toContain('v_uv = a_uv * u_uvScale');
  });
});
