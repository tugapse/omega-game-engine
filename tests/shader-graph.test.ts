/**
 * Compiled shader graphs as a game loads them: the file's checks, the GLSL
 * put into the template, texture units, and what a graph material saves.
 */
import { describe, expect, it, vi } from 'vitest';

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
  CompiledShaderGraph, DependencyManager, fillGraphTemplate, GRAPH_TEXTURE_UNITS, GraphMaterial, GraphShader,
  GraphUnlitShader, graphTextureUnits, ObjectInstanciator, parseCompiledShaderGraph, ShaderSources,
} from '../src';
import { Resources } from '../src/core/resources/resources';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { withIncludes } from '../src/shaders/shader-includes';
import { Texture } from '../src/textures/texture';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
new DependencyManager().registerDependencies();

const graph = (over: Partial<CompiledShaderGraph> = {}): CompiledShaderGraph => ({
  version: 1,
  mode: 'lit',
  declarations: 'uniform float p_bands;\nuniform sampler2D p_tex;',
  body: '    o.baseColor = texture(p_tex, i.uv).rgb * p_bands;',
  properties: [
    { name: 'Bands', uniform: 'p_bands', type: 'float', default: [8] },
    { name: 'Tex', uniform: 'p_tex', type: 'texture', default: 'builtin://white' },
  ],
  ...over,
});

describe('parseCompiledShaderGraph', () => {
  it('reads a file\'s text', () => {
    expect(parseCompiledShaderGraph(JSON.stringify(graph())).properties).toHaveLength(2);
  });

  it('refuses another version, mode or a broken property', () => {
    expect(() => parseCompiledShaderGraph(graph({ version: 2 }))).toThrow(/version/);
    expect(() => parseCompiledShaderGraph(graph({ mode: 'toon' as never }))).toThrow(/mode/);
    expect(() => parseCompiledShaderGraph(graph({ properties: [{ name: 'X', uniform: '1x', type: 'float', default: [1] }] }))).toThrow(/uniform/);
    expect(() => parseCompiledShaderGraph(graph({ properties: [{ name: 'X', uniform: 'p_x', type: 'vec3', default: [1, 2] }] }))).toThrow(/vec3/);
    const twice = graph().properties[0]!;
    expect(() => parseCompiledShaderGraph(graph({ properties: [twice, { ...twice, name: 'Y' }] }))).toThrow(/twice/);
  });
});

describe('graph templates', () => {
  for (const [mode, uri] of [['lit', ShaderSources.frag.graph_lit], ['unlit', ShaderSources.frag.graph_unlit]] as const) {
    it(`the ${mode} template takes the graph's GLSL`, () => {
      const source = fillGraphTemplate(withIncludes(EMBEDDED_SHADERS[uri]!), graph({ mode }));
      expect(source).toContain('uniform float p_bands;');
      expect(source).toContain('o.baseColor = texture(p_tex, i.uv).rgb * p_bands;');
      expect(source).not.toMatch(/@GRAPH_|@INCLUDE_/);
      expect(source).toContain('graphSurface(i, o);');
    });
  }

  it('keeps a `$` in the GLSL as it is', () => {
    expect(fillGraphTemplate('@GRAPH_DECLARATIONS', graph({ declarations: '// $& $1' }))).toBe('// $& $1');
  });

  it('the lit shader still shades through the surface', () => {
    const light = EMBEDDED_SHADERS[ShaderSources.frag.light]!;
    expect(light).toContain('vec3 shadeSurface(Surface s)');
    expect(light).toContain('return shadeSurface(defaultSurface(baseColor, uv));');
  });
});

describe('graphTextureUnits', () => {
  it('gives textures the free units in order, never the shadows\', fog\'s or reflections\'', () => {
    const units = graphTextureUnits(graph().properties);
    expect([...units]).toEqual([['p_tex', 0]]);
    for (const taken of [2, 7, 10, 11, 12, 13, 14, 15]) expect(GRAPH_TEXTURE_UNITS).not.toContain(taken);
  });

  it('refuses more textures than units', () => {
    const many = Array.from({ length: GRAPH_TEXTURE_UNITS.length + 1 }, (_, n) => ({ name: `T${n}`, uniform: `p_t${n}`, type: 'texture' as const, default: '' }));
    expect(() => graphTextureUnits(many)).toThrow(/textures/);
  });
});

describe('GraphMaterial', () => {
  vi.spyOn(Resources, 'for').mockReturnValue({
    getTexture: async (uri: string) => new Texture(gl, uri),
    getShader: async () => JSON.stringify(graph()),
  } as any);

  it('loads its graph from its file once', async () => {
    const m = new GraphMaterial();
    m.graphUri = 'asset://stripes.shader.json';
    const [a, b] = await Promise.all([m.loadGraph(), m.loadGraph()]);
    expect(a).toBe(b);
    expect(a.properties[0]!.name).toBe('Bands');
  });

  it('saves the file, its own values and textures, not the loaded graph', async () => {
    const m = new GraphMaterial();
    m.graphUri = 'asset://stripes.shader.json';
    await m.loadGraph();
    m.values['Bands'] = [3];
    m.textures['Tex'] = new Texture(gl, 'asset://wood.png');
    const json = JSON.parse(JSON.stringify(m.toJsonObject()));
    expect(json.graph).toBeUndefined();
    const back = new GraphMaterial();
    await back.fromJson(json);
    expect(back.graphUri).toBe('asset://stripes.shader.json');
    expect(back.values).toEqual({ Bands: [3] });
    expect(back.textures['Tex']!.textureUri).toBe('asset://wood.png');
  });

  it('keeps a graph without a file inside it', async () => {
    const m = new GraphMaterial();
    m.graph = graph();
    const back = new GraphMaterial();
    await back.fromJson(JSON.parse(JSON.stringify(m.toJsonObject())));
    expect(back.graph?.body).toBe(graph().body);
  });

  it('draws a property with the graph\'s default until it has its own', () => {
    const m = new GraphMaterial();
    const bands = graph().properties[0]!;
    expect(m.numbersOf(bands)).toEqual([8]);
    m.values['Bands'] = [2];
    expect(m.numbersOf(bands)).toEqual([2]);
    m.values['Bands'] = [1, 2];
    expect(m.numbersOf(bands)).toEqual([8]);
  });

  it('is made again from a saved renderer by class name', () => {
    const m = ObjectInstanciator.instanciateObjectFromJsonData<GraphMaterial>('GraphMaterial');
    expect(m).toBeInstanceOf(GraphMaterial);
    expect(ObjectInstanciator.instanciateObjectFromJsonData('GraphShader', [gl, m])).toBeInstanceOf(GraphShader);
    expect(ObjectInstanciator.instanciateObjectFromJsonData('GraphUnlitShader', [gl, m])).toBeInstanceOf(GraphUnlitShader);
  });
  it('a material knows its graph before its textures load', () => {
    const saved = new GraphMaterial();
    saved.graphUri = 'asset://g';
    saved.values = { Tint: [1, 0, 0, 1] };
    const material = new GraphMaterial();
    const loading = material.fromJson(saved.toJsonObject());
    expect(material.graphUri).toBe('asset://g');
    expect(material.values['Tint']).toEqual([1, 0, 0, 1]);
    return loading;
  });
});
