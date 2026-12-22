import { Resources } from '../core/resources/resources';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { LitMaterial } from '../materials/lit-material';
import { Texture } from '../textures/texture';
import { CompiledShaderGraph, GraphProperty, parseCompiledShaderGraph } from './compiled-shader-graph';

/**
 * A material drawn by a compiled shader graph: it names the graph's file and
 * holds its own values for the graph's properties. The lit values it inherits
 * (roughness, specular, metallic, reflection) are what the graph starts from
 * where it sets none.
 * @augments {LitMaterial}
 */
export class GraphMaterial extends LitMaterial {
  protected override _className = 'GraphMaterial';

  /** The compiled graph's file (`.shader.json`); empty when the graph is kept in the material. */
  public graphUri = '';

  /**
   * The compiled graph, once loaded. Set it directly to draw a graph that has
   * no file (the editor's preview): it is then saved in the material.
   */
  public graph: CompiledShaderGraph | null = null;

  /** The material's own numbers, by property name; the others keep the graph's defaults. */
  public values: Record<string, number[]> = {};

  /** The material's own textures, by property name; the others use the graph's defaults. */
  public textures: Record<string, Texture> = {};

  /** A graph file being read, so that shaders sharing the material read it once. */
  private loading: Promise<CompiledShaderGraph> | null = null;

  /**
   * Creates an instance of GraphMaterial.
   * @returns {GraphMaterial} A new instance of GraphMaterial.
   */
  static override instanciate(): GraphMaterial {
    return new GraphMaterial();
  }

  /**
   * The compiled graph, read from `graphUri` the first time.
   * @returns {Promise<CompiledShaderGraph>} A promise that resolves with the loaded graph.
   * @throws {Error} when there is no graph or its file is not a compiled graph.
   */
  public loadGraph(): Promise<CompiledShaderGraph> {
    if (this.graph) return Promise.resolve(this.graph);
    if (!this.graphUri) return Promise.reject(new Error('GraphMaterial: no shader graph set.'));
    this.loading ??= Resources.for().getShader(this.graphUri).then((text) => {
      this.graph = parseCompiledShaderGraph(text);
      return this.graph;
    }).finally(() => (this.loading = null));
    return this.loading;
  }

  /**
   * The numbers a property is drawn with: the material's, or the graph's default.
   * @param {GraphProperty} property One of the graph's number properties.
   * @returns {number[]} Its numbers.
   */
  public numbersOf(property: GraphProperty): number[] {
    const own = this.values[property.name];
    return own && own.length === (property.default as number[]).length ? own : (property.default as number[]);
  }

  /**
   * Serializes the material to a JSON structure.
   * @returns {JsonSerializedData} The serialized data of the material.
   */
  override toJsonObject(): JsonSerializedData {
    const textures: JsonSerializedData = {};
    for (const [name, texture] of Object.entries(this.textures)) textures[name] = texture.toJsonObject();
    return {
      ...super.toJsonObject(),
      graphUri: this.graphUri,
      ...(this.graphUri || !this.graph ? {} : { graph: this.graph }),
      values: structuredClone(this.values),
      graphTextures: textures,
    };
  }

  /**
   * Deserializes the material from a JSON structure.
   * @param {JsonSerializedData} jsonObject The data to load the material from.
   * @returns {Promise<void>} A promise that resolves when the material is fully loaded.
   */
  override async fromJson(jsonObject: JsonSerializedData): Promise<void> {
    // Read before anything is awaited: renderers do not wait for their material, and
    // the shader asks for the graph as soon as it initializes.
    this.graphUri = jsonObject['graphUri'] ?? '';
    this.graph = jsonObject['graph'] ? parseCompiledShaderGraph(jsonObject['graph']) : null;
    this.values = structuredClone(jsonObject['values'] ?? {});
    await super.fromJson(jsonObject);
    this.textures = {};
    for (const [name, json] of Object.entries((jsonObject['graphTextures'] ?? {}) as Record<string, JsonSerializedData>)) {
      if (!json?.['url']) continue;
      const texture = await Resources.for().getTexture(json['url']);
      texture.fromJson(json);
      this.textures[name] = texture;
    }
  }

  /**
   * Cleans up resources held by the material, specifically textures.
   */
  public override destroy(): void {
    super.destroy();
    for (const texture of Object.values(this.textures)) texture.destroy();
  }
}