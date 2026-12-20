/**
 * @fileoverview Puts a compiled graph into the graph shaders' GLSL template,
 * and gives its textures their units.
 */
import { CompiledShaderGraph, GraphProperty } from './compiled-shader-graph';

/**
 * The texture units a graph's textures may take. The others are taken while
 * a mesh draws: 2 shadows, 7 joints, 10 to 13 fog and scene copies, 14 and 15
 * reflections. The lit maps' units (0, 1, 3 to 6) are free: a graph binds no
 * lit maps.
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
 * The unit of each texture property, in the order the graph lists them.
 * @param properties The graph's properties.
 * @returns Uniform name to unit.
 * @throws Error when the graph has more textures than there are units.
 */
export function graphTextureUnits(properties: readonly GraphProperty[]): Map<string, number> {
  const textures = properties.filter((p) => p.type === 'texture');
  if (textures.length > GRAPH_TEXTURE_UNITS.length)
    throw new Error(`A shader graph may use ${GRAPH_TEXTURE_UNITS.length} textures, this one has ${textures.length}.`);
  return new Map(textures.map((p, index) => [p.uniform, GRAPH_TEXTURE_UNITS[index]!]));
}
