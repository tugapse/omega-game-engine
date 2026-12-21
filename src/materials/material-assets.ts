import { ObjectInstanciator } from '../core/object-instanciator';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import type { Shader } from '../shaders/shader';
import { ColorMaterial } from './color-material';

/**
 * Material files (`.mat`): a material saved on its own, shared by every
 * renderer that names it. The file holds the material's JSON, as a scene
 * holds it; renderers load it through `Resources.for(gl).materials`.
 */
export class MaterialAssets {
  /**
   * Makes the material a file holds.
   * @param text The file's text.
   * @param uri Where it was read from: it becomes the material's `assetUri`.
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

  /** The text of a material's file. */
  static text(material: ColorMaterial): string {
    const json = material.toJsonObject();
    delete json['assetUri'];
    return JSON.stringify(json, null, 2);
  }

  /**
   * The class of shader that draws a material: a shader graph's mode, or
   * lit or unlit as the material is.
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
   * A new shader that draws a material, with the settings of another saved
   * shader of the same class (its sources, defines…), but never its material.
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
