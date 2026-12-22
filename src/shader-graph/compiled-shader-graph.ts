/**
 * @fileoverview What the editor writes when it compiles a shader graph, and
 * what a game loads: the graph's GLSL and its properties. The nodes stay in
 * the editor; the engine never sees them.
 */

/** The version of the compiled form this engine reads. */
export const COMPILED_SHADER_GRAPH_VERSION = 1;

/** How a graph's surface is drawn: lit by the scene's lights, or as it is. */
export type ShaderGraphMode = 'lit' | 'unlit';

/** The kinds of value a graph property holds. Colours are sRGB vec4s. */
export type GraphPropertyType = 'float' | 'vec2' | 'vec3' | 'vec4' | 'color' | 'texture';

/** A value a material gives a property: numbers, or a texture's URI. */
export type GraphPropertyValue = number[] | string;

/** A value of the graph that each material may set (an exposed property). */
export interface GraphProperty {
  /** The name the editor shows, unique in the graph. */
  name: string;
  /** The GLSL uniform that holds it (declared in `declarations`). */
  uniform: string;
  type: GraphPropertyType;
  /** Numbers for the vector kinds, a texture URI (or built-in) for textures. */
  default: GraphPropertyValue;
}

/** A shader graph compiled to GLSL (a `.shader.json` asset). */
/** A value the game sets for every graph (ShaderGlobals), read by a graph's uniform. */
export interface GraphGlobal {
  name: string;
  uniform: string;
  type: 'float' | 'vec2' | 'vec3' | 'vec4';
  /** Used until the game sets the global. */
  default: number[];
}

/**
 * @interface CompiledShaderGraph
 * @description A shader graph compiled to GLSL (a `.shader.json` asset).
 * @property {number} version - The version of the compiled form this engine reads.
 * @property {ShaderGraphMode} mode - How a graph's surface is drawn: lit by the scene's lights, or as it is.
 * @property {string} declarations - GLSL at file scope: the graph's uniforms and helper functions.
 * @property {string} body - GLSL statements of `void graphSurface(GraphInput i, inout GraphOutput o)` (see glsl/graph/graph-input.glsl for what `i` and `o` hold).
 * @property {GraphProperty[]} properties - Exposed properties that can be set by materials.
 * @property {boolean} [readsScene] - If true, the graph reads what is drawn behind it (graphSceneColor, graphSceneDistance): only on transparent objects, whose view copies its colour and depth first.
 * @property {GraphGlobal[]} [globals] - The globals it reads (ShaderGlobals): sent on every draw.
 * @property {VertexShaderData} [vertex] - Its vertex stage, when it moves the vertices: GLSL at file scope, and the statements that set `vec3 offset` (world space) from `GraphInput i`.
 */
export interface CompiledShaderGraph {
  version: number;
  mode: ShaderGraphMode;
  /** GLSL at file scope: the graph's uniforms and helper functions. */
  declarations: string;
  /**
   * GLSL statements of `void graphSurface(GraphInput i, inout GraphOutput o)`
   * (see glsl/graph/graph-input.glsl for what `i` and `o` hold).
   */
  body: string;
  properties: GraphProperty[];
  /**
   * The graph reads what is drawn behind it (graphSceneColor, graphSceneDistance):
   * only on transparent objects, whose view copies its colour and depth first.
   */
  readsScene?: boolean;
  /** The globals it reads (ShaderGlobals): sent on every draw. */
  globals?: GraphGlobal[];
  /**
   * Its vertex stage, when it moves the vertices: GLSL at file scope, and the
   * statements that set `vec3 offset` (world space) from `GraphInput i`.
   */
  vertex?: {
    declarations: string;
    body: string;
    /** How far (m) the offset may move a vertex: the renderer's culling bounds grow by as much. */
    reach?: number;
  };
}

const MODES: readonly ShaderGraphMode[] = ['lit', 'unlit'];
const TYPES: readonly GraphPropertyType[] = ['float', 'vec2', 'vec3', 'vec4', 'color', 'texture'];
const UNIFORM_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * @function graphPropertySize
 * @description Returns the number of components for a given graph property type.
 * @param {GraphPropertyType} type - The type of the graph property.
 * @returns {number} The size of the value in components.
 */
export function graphPropertySize(type: GraphPropertyType): number {
  switch (type) {
    case 'float': return 1;
    case 'vec2': return 2;
    case 'vec3': return 3;
    case 'vec4':
    case 'color': return 4;
    case 'texture': return 0;
  }
}

/**
 * @function parseCompiledShaderGraph
 * @description Reads a compiled graph from its file's text or parsed JSON, checking its
 * shape so a broken file fails here and not in the GL compiler.
 * @param {string | unknown} data - The file's text, or the object it holds.
 * @returns {CompiledShaderGraph} The compiled graph.
 * @throws {Error} when the data is not a compiled graph this engine reads.
 */
export function parseCompiledShaderGraph(data: string | unknown): CompiledShaderGraph {
  const value = typeof data === 'string' ? JSON.parse(data) as unknown : data;
  if (!value || typeof value !== 'object') throw new Error('Compiled shader graph: not an object.');
  const graph = value as Partial<CompiledShaderGraph>;
  if (graph.version !== COMPILED_SHADER_GRAPH_VERSION)
    throw new Error(`Compiled shader graph: version ${String(graph.version)} is not ${COMPILED_SHADER_GRAPH_VERSION}.`);
  if (!MODES.includes(graph.mode as ShaderGraphMode)) throw new Error(`Compiled shader graph: unknown mode ${String(graph.mode)}.`);
  if (typeof graph.declarations !== 'string' || typeof graph.body !== 'string')
    throw new Error('Compiled shader graph: declarations and body must be text.');
  if (!Array.isArray(graph.properties)) throw new Error('Compiled shader graph: properties must be a list.');
  if (graph.readsScene !== undefined && typeof graph.readsScene !== 'boolean') throw new Error('Compiled shader graph: readsScene must be true or false.');
  const uniforms = new Set<string>();
  for (const p of graph.properties) checkProperty(p, uniforms);
  if (graph.globals !== undefined) {
    if (!Array.isArray(graph.globals)) throw new Error('Compiled shader graph: globals must be a list.');
    for (const g of graph.globals) checkGlobal(g, uniforms);
  }
  if (graph.vertex !== undefined && (typeof graph.vertex?.declarations !== 'string' || typeof graph.vertex?.body !== 'string'))
    throw new Error('Compiled shader graph: vertex must have declarations and body as text.');
  if (graph.vertex?.reach !== undefined && !(Number.isFinite(graph.vertex.reach) && graph.vertex.reach >= 0))
    throw new Error('Compiled shader graph: vertex reach must be a number of metres, 0 or more.');
  return graph as CompiledShaderGraph;
}

/**
 * @function checkProperty
 * @description Validates a single GraphProperty against compilation rules and tracks its uniform name.
 * @param {GraphProperty} p - The property to check.
 * @param {Set<string>} uniforms - A set tracking all used uniform names to detect duplicates.
 * @throws {Error} if the property is invalid or its uniform name is duplicated.
 */
function checkProperty(p: GraphProperty, uniforms: Set<string>): void {
  if (!p || typeof p.name !== 'string' || !UNIFORM_NAME.test(p.uniform ?? ''))
    throw new Error(`Compiled shader graph: property ${JSON.stringify(p?.name)} has no valid uniform.`);
  if (uniforms.has(p.uniform)) throw new Error(`Compiled shader graph: uniform ${p.uniform} is used twice.`);
  uniforms.add(p.uniform);
  if (!TYPES.includes(p.type)) throw new Error(`Compiled shader graph: property ${p.name} has unknown type ${String(p.type)}.`);
  const ok = p.type === 'texture'
    ? typeof p.default === 'string'
    : Array.isArray(p.default) && p.default.length === graphPropertySize(p.type) && p.default.every((n) => typeof n === 'number');
  if (!ok) throw new Error(`Compiled shader graph: property ${p.name} has a default that is not a ${p.type}.`);
}

const GLOBAL_TYPES: readonly GraphGlobal['type'][] = ['float', 'vec2', 'vec3', 'vec4'];

/**
 * @function checkGlobal
 * @description Validates a single GraphGlobal against compilation rules and tracks its uniform name.
 * @param {GraphGlobal} g - The global to check.
 * @param {Set<string>} uniforms - A set tracking all used uniform names to detect duplicates.
 * @throws {Error} if the global is invalid or its uniform name is duplicated.
 */
function checkGlobal(g: GraphGlobal, uniforms: Set<string>): void {
  if (!g || typeof g.name !== 'string' || !g.name || !UNIFORM_NAME.test(g.uniform ?? ''))
    throw new Error(`Compiled shader graph: global ${JSON.stringify(g?.name)} has no valid uniform.`);
  if (uniforms.has(g.uniform)) throw new Error(`Compiled shader graph: uniform ${g.uniform} is used twice.`);
  uniforms.add(g.uniform);
  if (!GLOBAL_TYPES.includes(g.type)) throw new Error(`Compiled shader graph: global ${g.name} has unknown type ${String(g.type)}.`);
  if (!Array.isArray(g.default) || g.default.length !== graphPropertySize(g.type) || !g.default.every((n) => typeof n === 'number'))
    throw new Error(`Compiled shader graph: global ${g.name} has a default that is not a ${g.type}.`);
}