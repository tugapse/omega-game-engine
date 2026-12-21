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
];

describe('graph scene functions', () => {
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

  it('the lit shader still reads the lights through the block', () => {
    const lit = withIncludes(EMBEDDED_SHADERS[ShaderSources.frag.default_lit]!);
    expect(count(lit, 'uniform LightsBlock')).toBe(1);
    expect(lit).not.toMatch(/@INCLUDE_/);
  });
});
