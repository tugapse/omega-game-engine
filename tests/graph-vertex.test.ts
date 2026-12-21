/**
 * A shader graph's vertex stage (vertex offset): the vertex shader gets
 * GRAPH_VERTEX and graphVertexOffset only when the graph moves its vertices.
 */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import { CompiledShaderGraph, parseCompiledShaderGraph } from '../src/shader-graph/compiled-shader-graph';
import { fillGraphVertex } from '../src/shader-graph/graph-source';
import { EMBEDDED_SHADERS } from '../src/shaders/embedded-shaders';
import { withIncludes } from '../src/shaders/shader-includes';
import { ShaderSources } from '../src/shaders/shader-sources';

const base: CompiledShaderGraph = { version: 1, mode: 'lit', declarations: '', body: '', properties: [] };
const wave: CompiledShaderGraph = {
  ...base,
  vertex: { declarations: 'uniform float p_height;', body: '    offset = vec3(0.0, sin(i.time) * p_height, 0.0);' },
};
const vertex = withIncludes(EMBEDDED_SHADERS[ShaderSources.vertex.default]!);

describe('graph vertex stage', () => {
  it('the vertex shader calls the offset only with GRAPH_VERTEX', () => {
    expect(vertex).toContain('#ifdef GRAPH_VERTEX');
    expect(vertex).toContain('vec3 graphVertexOffset(vec3 position, vec3 normal, vec2 uv);');
    expect(vertex.indexOf('graphVertexOffset(worldPosition.xyz')).toBeLessThan(vertex.indexOf('u_viewMatrix * worldPosition'));
  });

  it('a graph without one leaves the vertex shader as it is', () => {
    expect(fillGraphVertex(vertex, base)).toBe(vertex);
  });

  it('a graph with one defines GRAPH_VERTEX after the version and adds its function', () => {
    const filled = fillGraphVertex(vertex, wave);
    expect(filled.startsWith('#version 300 es\n#define GRAPH_VERTEX\n')).toBe(true);
    expect(filled).toContain('uniform float p_height;');
    expect(filled).toContain('vec3 graphVertexOffset(vec3 position, vec3 normal, vec2 uv) {');
    expect(filled.indexOf('offset = vec3(0.0, sin(i.time)')).toBeGreaterThan(filled.indexOf('void main()'));
  });

  it('the compiled file checks its vertex stage', () => {
    expect(parseCompiledShaderGraph({ ...wave }).vertex).toEqual(wave.vertex);
    expect(() => parseCompiledShaderGraph({ ...base, vertex: { body: 1 } })).toThrow();
  });

  it('a vertex stage may say how far it moves the vertices, in metres', () => {
    expect(parseCompiledShaderGraph({ ...wave, vertex: { ...wave.vertex!, reach: 0.4 } }).vertex!.reach).toBe(0.4);
    expect(() => parseCompiledShaderGraph({ ...wave, vertex: { ...wave.vertex!, reach: -1 } })).toThrow();
  });

  it('a renderer\'s culling bounds grow by its shader\'s margin', async () => {
    const { RendererBehaviour } = await import('../src');
    const renderer = Object.create(RendererBehaviour.prototype);
    renderer.mesh = { meshData: { vertices: [[-1, 0, 0], [1, 0, 0]] } };
    renderer.parent = { transform: { modelMatrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) } };
    const sphere = { center: new Float32Array(3), radius: 0 };
    renderer.shader = { boundsMargin: 0 };
    expect(renderer.worldBounds(sphere)).toBe(true);
    const flat = sphere.radius;
    renderer.shader = { boundsMargin: 0.5 };
    renderer.worldBounds(sphere);
    expect(sphere.radius).toBeCloseTo(flat + 0.5);
  }, 60000);
});
