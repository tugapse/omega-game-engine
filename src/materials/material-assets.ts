import { ObjectInstanciator } from '../core/object-instanciator';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import type { Shader } from '../shaders/shader';
import { ColorMaterial } from './color-material';

/**
 * MaterialAssets manages the serialization and deserialization of material assets.
 * It provides static methods to parse material data from text, serialize materials back to text,
 * and determine the appropriate shader class for a given material.
 */
export class MaterialAssets {
  /**
   * Makes the material a file holds.
   * @param text The file's text content, expected to be JSON.
   * @param uri Where the material was read from; this URI is assigned as the material's `assetUri`.
   * @returns A Promise that resolves to the fully parsed ColorMaterial instance.
   * @throws {Error} If JSON parsing fails or if the engine does not recognize the material's class name.
   */
  static async parse(text: string, uri: string): Promise<ColorMaterial> {
    const json = JSON.parse(text) as JsonSerializedData;
    const className = json['className'] ?? json['type'];
    const material = ObjectInstanciator.instanciateObjectFromJsonData<ColorMaterial>(className);
    if (!material) throw new Error(`${uri}: the engine has no material "${className}".`);
    material.assetUri = uri;
    await material.fromJson(json);
    material.assetUri = uri;
    return material;
  }

  /**
   * Serializes a ColorMaterial instance into its string representation (JSON format).
   * @param material The ColorMaterial instance to serialize.
   * @returns A string containing the JSON representation of the material, formatted with 2 spaces indentation.
   */
  static text(material: ColorMaterial): string {
    const json = material.toJsonObject();
    delete json['assetUri'];
    return JSON.stringify(json, null, 2);
  }

  /**
   * Determines the appropriate shader class name based on the material's properties.
   * This checks if the material has a loadGraph method to determine if it uses a shader graph,
   * otherwise it falls back to checking material properties like 'LitMaterial' or 'specularStrength'.
   * @param material The ColorMaterial instance to check.
   * @returns A Promise that resolves to the string name of the required shader class (e.g., 'GraphUnlitShader', 'LitShader').
   */
  static async shaderClassFor(material: ColorMaterial): Promise<string> {
    const graphOf = (material as unknown as { loadGraph?: () => Promise<{ mode: string }> }).loadGraph;
    if (typeof graphOf === 'function') {
      const graph = await graphOf.call(material);
      return graph.mode === 'unlit' ? 'GraphUnlitShader' : 'GraphShader';
    }
    return material.className === 'LitMaterial' || 'specularStrength' in material ? 'LitShader' : 'UnlitShader';
  }

  /**
   * Creates a new Shader instance configured for a specific material.
   * It determines the correct shader class, instantiates it, and optionally applies settings from another shader.
   * @param gl The WebGL2RenderingContext required for shader creation.
   * @param material The ColorMaterial whose properties should drive the shader configuration.
   * @param settings Optional JSON data containing settings for the shader, which can override defaults.
   * @returns A Promise that resolves to the configured Shader instance.
   * @throws {Error} If the engine does not have a shader class matching the determined type.
   */
  static async shaderFor(gl: WebGL2RenderingContext, material: ColorMaterial, settings?: JsonSerializedData): Promise<Shader> {
    const className = await this.shaderClassFor(material);
    const shader = ObjectInstanciator.instanciateObjectFromJsonData<Shader>(className, [gl, material]);
    if (!shader) throw new Error(`The engine has no shader "${className}".`);
    if (settings && settings['className'] === className) {
      const { material: _ignored, ...rest } = settings;
      await shader.fromJson(rest as JsonSerializedData);
    }
    return shader;
  }
}