/**
 * Values a game sets for every shader graph (ShaderGlobals) and how a compiled
 * graph lists the ones it reads.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import { GraphGlobal, parseCompiledShaderGraph } from '../src/shader-graph/compiled-shader-graph';
import { ShaderGlobals } from '../src/shader-graph/shader-globals';
import { globalValue } from '../src/shader-graph/graph-binding';

const WIND: GraphGlobal = { name: 'wind', uniform: 'g_wind', type: 'vec3', default: [1, 0, 0] };
const base = { version: 1, mode: 'unlit', declarations: '', body: '', properties: [] };

describe('ShaderGlobals', () => {
  afterEach(() => ShaderGlobals.clear());

  it('gives the default until the game sets a global', () => {
    expect(globalValue(WIND)).toEqual([1, 0, 0]);
    ShaderGlobals.set('wind', [0, 2, 3]);
    expect(globalValue(WIND)).toEqual([0, 2, 3]);
    ShaderGlobals.delete('wind');
    expect(globalValue(WIND)).toEqual([1, 0, 0]);
  });

  it('fits what the game set to the uniform', () => {
    ShaderGlobals.set('wind', 5);
    expect(globalValue(WIND)).toEqual([5, 0, 0]);
    ShaderGlobals.set('wind', [1, 2, 3, 4]);
    expect(globalValue(WIND)).toEqual([1, 2, 3]);
    expect(globalValue({ ...WIND, type: 'vec4', default: [0, 0, 0, 0] })).toEqual([1, 2, 3, 4]);
  });

  it('refuses what no uniform can take', () => {
    expect(() => ShaderGlobals.set('a', [])).toThrow();
    expect(() => ShaderGlobals.set('a', [1, 2, 3, 4, 5])).toThrow();
    expect(() => ShaderGlobals.set('a', Number.NaN)).toThrow();
  });

  it('a compiled graph lists its globals, checked', () => {
    expect(parseCompiledShaderGraph({ ...base, globals: [WIND] }).globals).toEqual([WIND]);
    expect(() => parseCompiledShaderGraph({ ...base, globals: [{ ...WIND, default: [1] }] })).toThrow();
    expect(() => parseCompiledShaderGraph({ ...base, globals: [{ ...WIND, type: 'texture' }] })).toThrow();
    const property = { name: 'p', uniform: 'g_wind', type: 'float', default: [0] };
    expect(() => parseCompiledShaderGraph({ ...base, properties: [property], globals: [WIND] })).toThrow();
  });
});
