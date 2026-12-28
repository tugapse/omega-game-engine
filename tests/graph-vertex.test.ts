/**
 * A shader graph's vertex stage (vertex offset): the vertex shader gets
 * GRAPH_VERTEX and graphVertex only when the graph moves its vertices.
 */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import { CompiledShaderGraph, parseCompiledShaderGraph } from '../src/shader-graph/compiled-shader-graph';
import { fillGraphTemplate, fillGraphVertex, graphInputSource, graphMovesVertices } from '../src/shader-graph/graph-source';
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
    expect(vertex).toContain('void graphVertex(inout vec3 position,');
    expect(vertex.indexOf('graphVertex(worldPosition.xyz')).toBeLessThan(vertex.indexOf('u_viewMatrix * worldPosition'));
  });

  it('a graph without one leaves the vertex shader as it is', () => {
    expect(fillGraphVertex(vertex, base)).toBe(vertex);
  });

  it('a graph with one defines GRAPH_VERTEX after the version and adds its function', () => {
    const filled = fillGraphVertex(vertex, wave);
    expect(filled.startsWith('#version 300 es\n#define GRAPH_VERTEX\n')).toBe(true);
    expect(filled).toContain('uniform float p_height;');
    expect(filled).toContain('void graphVertexBody(GraphInput i, inout vec3 offset');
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

  it('defines what the graph reads of the mesh in both stages, with or without a vertex stage', () => {
    const reads: CompiledShaderGraph = { ...base, inputs: ['color', 'object'] };
    expect(fillGraphVertex(vertex, reads).startsWith('#version 300 es\n#define GRAPH_COLOR\n#define GRAPH_OBJECT\n')).toBe(true);
    expect(fillGraphVertex(vertex, reads)).not.toContain('#define GRAPH_VERTEX');
    expect(fillGraphTemplate(graphInputSource(), reads)).toContain('#define GRAPH_COLOR\n#define GRAPH_OBJECT\n');
    expect(() => parseCompiledShaderGraph({ ...base, inputs: ['smell'] })).toThrow(/inputs/);
  });

  it('works the normals out from the neighbours only when asked', () => {
    expect(fillGraphVertex(vertex, wave)).not.toContain('graphNeighbour');
    expect(fillGraphVertex(vertex, { ...wave, vertex: { ...wave.vertex!, autoNormals: true } })).toContain('cross(sideAt - offset, alongAt - offset)');
  });

  it('has a shadow of its own only when the vertices move', () => {
    expect(graphMovesVertices(base)).toBe(false);
    expect(graphMovesVertices(wave)).toBe(true);
    expect(graphMovesVertices({ ...base, vertex: { declarations: '', body: '    offset += i.normal;' } })).toBe(true);
    expect(graphMovesVertices({ ...base, vertex: { declarations: 'out vec3 v_graph0;', body: '    v_graph0 = i.normal;' } })).toBe(false);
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
