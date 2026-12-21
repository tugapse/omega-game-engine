/**
 * The scene functions shader graphs read (glsl/graph/graph-scene.glsl): both
 * graph shaders have them, and the lights block is declared once in each.
 */
import { describe, expect, it } from 'vitest';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { withIncludes } from '../src/shaders/shader-includes';
import { ShaderSources } from '../src/shaders/shader-sources';

const count = (text: string, part: string) => text.split(part).length - 1;
const SCENE_FUNCTIONS = [
  'graphObjectPosition()', 'graphObjectScale()', 'graphScreenUv(vec3 position)', 'graphScreenAspect()',
  'graphCameraForward()', 'graphMainLightDirection()', 'graphMainLightColor()', 'graphAmbientLight(vec3 n)',
  'graphSceneUv()', 'graphSceneColor(vec2 screenUv)', 'graphSceneDistance(vec2 screenUv)', 'graphPixelDistance(vec3 position)',
  'graphSceneReflection(vec3 from, vec3 direction)',
];

import { parseCompiledShaderGraph } from '../src/shader-graph/compiled-shader-graph';

describe('graph scene functions', () => {
  it('a compiled graph may say it reads the scene behind it', () => {
    const base = { version: 1, mode: 'unlit', declarations: '', body: '', properties: [] };
    expect(parseCompiledShaderGraph({ ...base, readsScene: true }).readsScene).toBe(true);
    expect(parseCompiledShaderGraph(base).readsScene).toBeUndefined();
    expect(() => parseCompiledShaderGraph({ ...base, readsScene: 'yes' })).toThrow();
  });

  for (const stage of ['graph_lit', 'graph_unlit'] as const) {
    const source = withIncludes(EMBEDDED_SHADERS[ShaderSources.frag[stage]]!);

    it(`${stage} has every scene function, before the graph`, () => {
      for (const fn of SCENE_FUNCTIONS) expect(source).toContain(fn);
      expect(source.indexOf('graphMainLightColor()')).toBeLessThan(source.indexOf('void graphSurface('));
    });

    it(`${stage} declares the lights block once and leaves no include behind`, () => {
      expect(count(source, 'uniform LightsBlock')).toBe(1);
      expect(count(source, 'vec3 ambientAt(')).toBe(1);
      expect(source).not.toMatch(/@INCLUDE_/);
    });
  }

  it('only the lit graph has the lighting functions, after the lights', () => {
    const lit = withIncludes(EMBEDDED_SHADERS[ShaderSources.frag.graph_lit]!);
    const unlit = withIncludes(EMBEDDED_SHADERS[ShaderSources.frag.graph_unlit]!);
    for (const fn of [
      'graphDirectLight(vec3 n)', 'graphLocalLight(vec3 n)', 'graphMainShadow(vec3 n)',
      'graphEnvironment(vec3 position, vec3 direction, float blur)', 'graphFog(vec3 color, vec3 position)',
      'graphHighlight(vec3 n, vec3 toEye, float sharpness)',
    ]) {
      expect(lit).toContain(fn);
      expect(unlit).not.toContain(fn);
    }
    expect(lit.indexOf('vec3 applySpotLight(')).toBeLessThan(lit.indexOf('vec3 graphDirectLight('));
    expect(lit.indexOf('vec3 graphDirectLight(')).toBeLessThan(lit.indexOf('void graphSurface('));
    expect(lit).toContain('#ifdef GRAPH_LIT_COLOR');
    expect(count(unlit, 'o.litColor = vec3(0.0);')).toBe(1);
  });

  it('the scene reflection follows the scene mirror, which finds viewDistance before it', () => {
    for (const stage of ['graph_lit', 'graph_unlit'] as const) {
      const source = withIncludes(EMBEDDED_SHADERS[ShaderSources.frag[stage]]!);
      expect(count(source, 'vec4 sceneMirror(')).toBe(1);
      expect(source.indexOf('float viewDistance(')).toBeLessThan(source.indexOf('vec4 sceneMirror('));
      expect(source.indexOf('vec4 sceneMirror(')).toBeLessThan(source.indexOf('vec4 graphSceneReflection('));
    }
  });

  it('a lit graph may leave out the final fog (GRAPH_NO_FOG)', () => {
    const lit = withIncludes(EMBEDDED_SHADERS[ShaderSources.frag.graph_lit]!);
    const main = lit.slice(lit.indexOf('void main()'));
    expect(main.indexOf('#ifndef GRAPH_NO_FOG')).toBeGreaterThan(-1);
    expect(main.indexOf('#ifndef GRAPH_NO_FOG')).toBeLessThan(main.indexOf('applyFog('));
  });

  it('the lit shader still reads the lights through the block', () => {
    const lit = withIncludes(EMBEDDED_SHADERS[ShaderSources.frag.default_lit]!);
    expect(count(lit, 'uniform LightsBlock')).toBe(1);
    expect(lit).not.toMatch(/@INCLUDE_/);
  });
});
