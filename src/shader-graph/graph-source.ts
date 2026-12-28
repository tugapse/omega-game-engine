/**
 * @fileoverview Puts a compiled graph into the graph shaders' GLSL template,
 * and gives its textures their units.
 */
import { EMBEDDED_SHADERS } from '../shaders/embedded-shaders';
import { ShaderSources } from '../shaders/shader-sources';
import { CompiledShaderGraph, GraphMeshInput, GraphProperty } from './compiled-shader-graph';

/**
 * The texture units a graph's textures may take. The others are taken while
 * a mesh draws: 2 shadows, 7 joints, 10 to 13 fog and scene copies, 14 and 15
 * reflections. The lit maps' units (0, 1, 3 to 6) are free: a graph binds no
 * lit maps.
 */
export const GRAPH_TEXTURE_UNITS: readonly number[] = [0, 1, 3, 4, 5, 6, 8, 9];

const INPUT_DEFINES: Readonly<Record<GraphMeshInput, string>> = {
  color: 'GRAPH_COLOR', uv2: 'GRAPH_UV2', object: 'GRAPH_OBJECT', ids: 'GRAPH_IDS',
};

/** The `#define` lines of what a graph reads of the mesh besides the usual, for both stages; '' for none. */
export function graphInputDefines(graph: CompiledShaderGraph): string {
  return (graph.inputs ?? []).map((i) => `#define ${INPUT_DEFINES[i]}\n`).join('');
}

/**
 * The template with the graph's GLSL in place of its markers.
 * @param template The graph shader's source, its includes already in.
 * @param graph The compiled graph.
 * @returns The source to compile.
 */
export function fillGraphTemplate(template: string, graph: CompiledShaderGraph): string {
  // Functions as replacements: GLSL may hold `$`, which a string would read as a pattern.
  return template
    .replace('@GRAPH_INPUTS', () => graphInputDefines(graph))
    .replace('@GRAPH_DECLARATIONS', () => graph.declarations)
    .replace('@GRAPH_BODY', () => graph.body);
}

/** Whether a graph's vertex stage moves the vertices, and does not only work values out for the pixels. */
export function graphMovesVertices(graph: CompiledShaderGraph): boolean {
  return /\boffset\s*\+?=/.test(graph.vertex?.body ?? '');
}

/** How far apart (m) the neighbours are that tell how the moved surface is turned. */
const NORMAL_STEP = '0.01';

/** The offset of two neighbours on the surface gives the normal of what the graph makes of it. */
const AUTO_NORMALS = `
    vec3 side = normalize(cross(abs(normal0.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), normal0));
    vec3 along = cross(normal0, side);
    vec3 sideAt = graphNeighbour(i, side * ${NORMAL_STEP}), alongAt = graphNeighbour(i, along * ${NORMAL_STEP});`;

/**
 * The graph's vertex stage, to add after a vertex shader's main: the body of
 * `graphVertex` (see glsl/vertex/default.vert), with GraphInput filled as the
 * vertex knows it. The shader has `u_time`, `u_worldMatrix` and `u_viewMatrix`.
 * @param graph The compiled graph; it has a vertex stage.
 * @returns GLSL.
 */
export function graphVertexSource(graph: CompiledShaderGraph): string {
  const auto = !!graph.vertex?.autoNormals;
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
    vec4 color;
    vec2 uv2;
    vec3 objectPosition;
    vec3 objectNormal;
    vec2 ids;
};
#ifndef FADE
uniform vec3 u_cameraPosition;
#endif
mat4 graphObjectMatrix() { return u_worldMatrix; }
mat4 graphViewMatrix() { return u_viewMatrix; }
vec3 graphTangentNormal(GraphInput i, vec3 texel, float strength) {
    if (length(i.tangent) < 0.0001 || length(i.bitangent) < 0.0001) return i.normal;
    vec3 n = mat3(normalize(i.tangent), normalize(i.bitangent), i.normal) * (texel * 2.0 - 1.0);
    return normalize(mix(i.normal, normalize(n), strength));
}
${graph.vertex?.declarations ?? ''}
void graphVertexBody(GraphInput i, inout vec3 offset, inout vec3 normal, inout vec3 tangent) {
${graph.vertex?.body ?? ''}
}
${auto ? `
// Where a point beside the vertex goes, from the vertex as the mesh has it.
vec3 graphNeighbour(GraphInput i, vec3 away) {
    vec3 offset = vec3(0.0), normal = i.normal, tangent = i.tangent;
    i.position += away;
    i.objectPosition += inverse(mat3(graphObjectMatrix())) * away;
    graphVertexBody(i, offset, normal, tangent);
    return away + offset;
}
` : ''}
void graphVertex(inout vec3 position, inout vec3 normal, inout vec3 tangent, inout vec3 bitangent, vec2 uv, vec3 objectPosition, vec3 objectNormal) {
    vec3 normal0 = normalize(normal), tangent0 = tangent;
    GraphInput i;
    i.uv = uv;
    i.position = position;
    i.normal = normal0;
    i.tangent = tangent;
    i.bitangent = bitangent;
    vec3 toCamera = u_cameraPosition - position;
    i.viewDir = length(toCamera) > 0.0001 ? normalize(toCamera) : vec3(0.0, 0.0, 1.0);
    i.time = u_time;
    i.color = vec4(1.0);
    i.uv2 = uv;
    i.objectPosition = objectPosition;
    i.objectNormal = normalize(objectNormal);
    i.ids = vec2(float(gl_VertexID), float(gl_InstanceID));
#ifdef GRAPH_COLOR
    i.color = v_vertexColor;
#endif
#ifdef GRAPH_UV2
    i.uv2 = v_uv2;
#endif
${auto ? AUTO_NORMALS : ''}
    vec3 offset = vec3(0.0), turned = normal0;
    graphVertexBody(i, offset, turned, tangent);
${auto ? '    turned = normalize(cross(sideAt - offset, alongAt - offset));' : ''}
    position += offset;
    if (turned == normal0 && tangent == tangent0) return;
    // The tangents follow the normal; those the mesh does not have stay 0.
    float hand = dot(cross(normal0, tangent0), bitangent) < 0.0 ? -1.0 : 1.0;
    normal = normalize(turned);
    tangent -= normal * dot(normal, tangent);
    bitangent = cross(normal, tangent) * hand;
}
`;
}

/**
 * A vertex shader as a graph needs it: what it reads of the mesh defined, and
 * its vertex stage (GRAPH_VERTEX, graphVertex) added at the end. Unchanged
 * when the graph has neither.
 * @param source The vertex shader (default.vert), its includes already in.
 * @param graph The compiled graph.
 */
export function fillGraphVertex(source: string, graph: CompiledShaderGraph): string {
  const defines = graphInputDefines(graph) + (graph.vertex ? '#define GRAPH_VERTEX\n' : '');
  if (!defines) return source;
  const end = source.indexOf('\n');
  return `${source.slice(0, end + 1)}${defines}${source.slice(end + 1)}\n${graph.vertex ? graphVertexSource(graph) : ''}`;
}

/**
 * The unit of each texture and cubemap property, in the order the graph lists them.
 * @param properties The graph's properties.
 * @returns Uniform name to unit.
 * @throws Error when the graph has more textures than there are units.
 */
export function graphTextureUnits(properties: readonly GraphProperty[]): Map<string, number> {
  const textures = properties.filter((p) => p.type === 'texture' || p.type === 'cubemap');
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
