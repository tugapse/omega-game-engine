/**
 * Material files (.mat): read and written, the shader that draws them, and one
 * material shared by the renderers that name it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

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

import {
  Color, DependencyManager, GraphMaterial, GraphShader, GraphUnlitShader, LitMaterial, LitShader, MaterialAssets,
  MeshRendererBehaviour, UnlitMaterial, UnlitShader,
} from '../src';
import { Resources } from '../src/core/resources/resources';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
new DependencyManager().registerDependencies();

/** Serves these files as text. */
function serve(files: Record<string, string>): void {
  Resources.setLoader({
    loadText: async (uri) => {
      if (!(uri in files)) throw new Error(`no ${uri}`);
      return files[uri]!;
    },
    loadImage: async () => { throw new Error('no images here'); },
  } as any);
}

const unlitGraph = JSON.stringify({ version: 1, mode: 'unlit', declarations: '', body: '', properties: [] });

afterEach(() => {
  Resources.clear();
  Resources.setLoader(null);
});

describe('MaterialAssets', () => {
  it('writes a material without its own file name, and reads it back', async () => {
    const m = new LitMaterial();
    m.assetUri = 'asset://old';
    m.color = new Color(0.2, 0.4, 0.6, 1);
    m.roughness = 0.7;
    const text = MaterialAssets.text(m);
    expect(JSON.parse(text).assetUri).toBeUndefined();
    const back = (await MaterialAssets.parse(text, 'asset://rock')) as LitMaterial;
    expect(back).toBeInstanceOf(LitMaterial);
    expect(back.assetUri).toBe('asset://rock');
    expect(back.roughness).toBe(0.7);
    expect(back.color.g).toBeCloseTo(0.4);
  });

  it('refuses a material the engine does not have', async () => {
    await expect(MaterialAssets.parse('{"className":"Nope"}', 'asset://x')).rejects.toThrow(/Nope/);
  });

  it('picks the shader that draws a material', async () => {
    expect(await MaterialAssets.shaderClassFor(new LitMaterial())).toBe('LitShader');
    expect(await MaterialAssets.shaderClassFor(new UnlitMaterial())).toBe('UnlitShader');
    serve({ 'asset://g': unlitGraph });
    const graph = new GraphMaterial();
    graph.graphUri = 'asset://g';
    expect(await MaterialAssets.shaderClassFor(graph)).toBe('GraphUnlitShader');
    graph.graph = { ...JSON.parse(unlitGraph), mode: 'lit' };
    expect(await MaterialAssets.shaderClassFor(graph)).toBe('GraphShader');
    expect(await MaterialAssets.shaderFor(gl, new LitMaterial())).toBeInstanceOf(LitShader);
    expect(await MaterialAssets.shaderFor(gl, new UnlitMaterial())).toBeInstanceOf(UnlitShader);
  });

  it('a material saved in a scene keeps its file name', () => {
    const m = new LitMaterial();
    m.assetUri = 'asset://rock';
    const back = new LitMaterial();
    void back.fromJson(m.toJsonObject());
    expect(back.assetUri).toBe('asset://rock');
  });
});

describe('renderers and material files', () => {
  const rock = () => {
    const m = new LitMaterial();
    m.roughness = 0.3;
    return MaterialAssets.text(m);
  };

  it('share one material', async () => {
    serve({ 'asset://rock': rock() });
    const a = new MeshRendererBehaviour(gl);
    const b = new MeshRendererBehaviour(gl);
    const sa = await a.useMaterialAsset('asset://rock');
    const sb = await b.useMaterialAsset('asset://rock');
    expect(sa).toBeInstanceOf(LitShader);
    expect(sa.material).toBe(sb.material);
    expect(a.materialAssetUri).toBe('asset://rock');
    expect(Resources.for(gl).materials.stats()).toMatchObject({ entries: 1, references: 2 });
  });

  it('let go of the file when another shader draws', async () => {
    serve({ 'asset://rock': rock() });
    const r = new MeshRendererBehaviour(gl);
    await r.useMaterialAsset('asset://rock');
    r.useShader(new LitShader(gl, new LitMaterial()));
    expect(r.materialAssetUri).toBe('');
  });

  it('loaded from a scene, draw the file instead of the copy', async () => {
    serve({ 'asset://rock': rock(), 'asset://g': unlitGraph });
    const saved = new MeshRendererBehaviour(gl);
    const copy = new GraphMaterial();
    copy.graphUri = 'asset://g';
    copy.assetUri = 'asset://graph-mat';
    serve({ 'asset://g': unlitGraph, 'asset://graph-mat': MaterialAssets.text(copy) });
    saved.useShader(new GraphUnlitShader(gl, copy));
    const r = new MeshRendererBehaviour(gl);
    r.fromJson(saved.toJsonObject());
    expect(r.shader).toBeInstanceOf(GraphUnlitShader);
    await vi.waitFor(() => expect(r.materialAssetUri).toBe('asset://graph-mat'));
    expect(r.shader!.material).not.toBe(copy);
    expect(r.shader).toBeInstanceOf(GraphUnlitShader);
    expect(GraphShader).toBeDefined();
  });
});
