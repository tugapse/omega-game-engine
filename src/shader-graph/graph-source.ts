/**
 * @fileoverview Puts a compiled graph into the graph shaders' GLSL template,
 * and gives its textures their units.
 */
import { EMBEDDED_SHADERS } from '../shaders/embedded-shaders';
import { ShaderSources } from '../shaders/shader-sources';
import { CompiledShaderGraph, GraphProperty } from './compiled-shader-graph';

/**
 * The texture units a graph's textures may take. The others are taken while
 * a mesh draws: 2 shadows, 7 joints, 10 to 13 fog and scene copies, 14 and 15
 * reflections. The lit maps' units (0, 1, 3 to 6) are free: a graph binds no
 * lit maps.
 * @type {readonly number[]}
 */
export const GRAPH_TEXTURE_UNITS: readonly number[] = [0, 1, 3, 4, 5, 6, 8, 9];

/**
 * The template with the graph's GLSL in place of its two markers.
 * @param template The graph shader's source, its includes already in.
 * @param graph The compiled graph.
 * @returns The source to compile.
 */
export function fillGraphTemplate(template: string, graph: CompiledShaderGraph): string {
  // Functions as replacements: GLSL may hold `$`, which a string would read as a pattern.
  return template
    .replace('@GRAPH_DECLARATIONS', () => graph.declarations)
    .replace('@GRAPH_BODY', () => graph.body);
}

/**
 * The graph's vertex stage, to add after a vertex shader's main: the body of
 * `graphVertexOffset` (see glsl/vertex/default.vert), with GraphInput filled
 * as the vertex knows it (no tangents).
 * @param graph The compiled graph; it has a vertex stage.
 * @returns GLSL.
 */
export function graphVertexSource(graph: CompiledShaderGraph): string {
  return `
// The shader graph's vertex stage.
struct GraphInput {
    vec2 uv;
    vec3 position;
    vec3 normal;
    vec3 tangent;
    vec3 bitangent;
    vec3 viewDir;
    float time;
};
#ifndef FADE
uniform vec3 u_cameraPosition;
#endif
${graph.vertex?.declarations ?? ''}
vec3 graphVertexOffset(vec3 position, vec3 normal, vec2 uv) {
    GraphInput i;
    i.uv = uv;
    i.position = position;
    i.normal = normal;
    i.tangent = vec3(0.0);
    i.bitangent = vec3(0.0);
    vec3 toCamera = u_cameraPosition - position;
    i.viewDir = length(toCamera) > 0.0001 ? normalize(toCamera) : vec3(0.0, 0.0, 1.0);
    i.time = u_time;
    vec3 offset = vec3(0.0);
${graph.vertex?.body ?? ''}
    return offset;
}
`;
}

/**
 * A vertex shader with the graph's vertex stage: GRAPH_VERTEX defined and
 * graphVertexOffset added at the end. Unchanged when the graph has none.
 * @param source The vertex shader (default.vert), its includes already in.
 * @param graph The compiled graph.
 * @returns The modified vertex shader source.
 */
export function fillGraphVertex(source: string, graph: CompiledShaderGraph): string {
  if (!graph.vertex) return source;
  const end = source.indexOf('\n');
  return `${source.slice(0, end + 1)}#define GRAPH_VERTEX\n${source.slice(end + 1)}\n${graphVertexSource(graph)}`;
}

/**
 * The unit of each texture property, in the order the graph lists them.
 * @param properties The graph's properties.
 * @returns Uniform name to unit mapping.
 * @throws Error when the graph has more textures than there are units.
 */
export function graphTextureUnits(properties: readonly GraphProperty[]): Map<string, number> {
  const textures = properties.filter((p) => p.type === 'texture');
  if (textures.length > GRAPH_TEXTURE_UNITS.length)
    throw new Error(`A shader graph may use ${GRAPH_TEXTURE_UNITS.length} textures, this one has ${textures.length}.`);
  return new Map(textures.map((p, index) => [p.uniform, GRAPH_TEXTURE_UNITS[index]!]));
}

/**
 * The GLSL every graph is compiled against (glsl/graph/graph-input.glsl):
 * `GraphInput`, `GraphOutput`, `graphInput()` and the two markers. For tools
 * that draw a graph outside the engine, such as an editor's preview.
 * @returns The source.
 */
export function graphInputSource(): string {
  return EMBEDDED_SHADERS[ShaderSources.frag.graph_input]!;
}