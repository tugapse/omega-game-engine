/**
 * What a lit material and a renderer keep when saved and loaded again: the
 * material's maps and shine, the renderer's layer, shadows, blending,
 * culling and depth. No GPU: the GL context and textures are fakes.
 */
import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

vi.mock('../src/textures/texture', async (importOriginal) => {
  const original: any = await importOriginal();
  class Texture extends original.Texture {
    override load = vi.fn(async () => {});
  }
  return { ...original, Texture };
});

import { DependencyManager, LitMaterial, LitShader, MeshRendererBehaviour, RenderLayer } from '../src';
import { Resources } from '../src/core/resources/resources';
import { BuiltinTextures } from '../src/core/resources/builtin-textures';
import { Texture } from '../src/textures/texture';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
new DependencyManager().registerDependencies();
vi.spyOn(Resources, 'for').mockReturnValue({ getTexture: async (uri: string) => new Texture(gl, uri) } as any);

const texture = (uri: string) => new Texture(gl, uri);

describe('LitMaterial saved', () => {
  it('keeps its maps and its shine', async () => {
    const m = new LitMaterial();
    m.normalTex = texture('asset://n.png');
    m.specularTex = texture('asset://s.png');
    m.roughnessTex = texture('asset://r.png');
    m.aoTex = texture('asset://ao.png');
    m.emissiveTex = texture('asset://glow.png');
    m.specularStrength = 0.08;
    m.roughness = 0.8;
    Object.assign(m.emissiveColor, { r: 1, g: 0.5, b: 0.25 });
    m.emissiveStrength = 6;
    const back = new LitMaterial();
    await back.fromJson(JSON.parse(JSON.stringify(m.toJsonObject())));
    expect(back.normalTex?.textureUri).toBe('asset://n.png');
    expect(back.specularTex?.textureUri).toBe('asset://s.png');
    expect(back.roughnessTex?.textureUri).toBe('asset://r.png');
    expect(back.aoTex?.textureUri).toBe('asset://ao.png');
    expect(back.emissiveTex?.textureUri).toBe('asset://glow.png');
    expect(back.specularStrength).toBe(0.08);
    expect(back.roughness).toBe(0.8);
    expect([back.emissiveColor.r, back.emissiveColor.g, back.emissiveColor.b, back.emissiveStrength]).toEqual([1, 0.5, 0.25, 6]);
  });

  it('does not save the built-in textures put in empty slots', () => {
    const m = new LitMaterial();
    m.emissiveTex = texture(BuiltinTextures.black);
    m.aoTex = texture(BuiltinTextures.white);
    const json = m.toJsonObject();
    expect(json['emissiveTex']).toBeUndefined();
    expect(json['aoTex']).toBeUndefined();
  });

  it('keeps its defaults for values older files lack', async () => {
    const old = new LitMaterial().toJsonObject();
    delete old['specularStrength'];
    delete old['roughness'];
    const m = new LitMaterial();
    await m.fromJson(old);
    expect(m.specularStrength).toBe(0.5);
    expect(m.roughness).toBe(0.01);
  });

  it('reads the maps older files kept beside it in the shader', async () => {
    const shader = new LitShader(gl, new LitMaterial());
    const material = new LitMaterial().toJsonObject();
    await shader.fromJson({ className: 'LitShader', material, emissiveTex: texture('asset://old-glow.png').toJsonObject() });
    expect(shader.material.emissiveTex?.textureUri).toBe('asset://old-glow.png');
  });
});

describe('Renderer saved', () => {
  const saved = (r: MeshRendererBehaviour) => {
    r.shader = new LitShader(gl, new LitMaterial());
    return JSON.parse(JSON.stringify(r.toJsonObject()));
  };

  it('keeps its layer, shadows, blending, culling and depth', () => {
    const r = new MeshRendererBehaviour(gl);
    r.renderLayer = RenderLayer.TRANSPARENT;
    r.castShadows = false;
    r.writeToDepthBuffer = false;
    r.enableBlend = false;
    r.enableCullFace = false;
    r.blendMode = { sourcefactor: 7, destfactor: 9 } as any;
    const back = new MeshRendererBehaviour(gl);
    back.fromJson(saved(r));
    expect(back.renderLayer).toBe(RenderLayer.TRANSPARENT);
    expect(back.castShadows).toBe(false);
    expect(back.writeToDepthBuffer).toBe(false);
    expect(back.enableBlend).toBe(false);
    expect(back.enableCullFace).toBe(false);
    expect(back.blendMode).toEqual({ sourcefactor: 7, destfactor: 9 });
  });

  it('keeps its own defaults when loading a file without them', () => {
    const json = saved(new MeshRendererBehaviour(gl));
    for (const key of MeshRendererBehaviour.DRAW_SETTINGS) delete json[key];
    const back = new MeshRendererBehaviour(gl);
    back.castShadows = false;
    back.fromJson(json);
    expect(back.castShadows).toBe(false);
    expect(back.renderLayer).toBe(RenderLayer.OPAQUE);
  });
});
