import { Resources } from '../core/resources/resources';
import { SHADER_INCLUDES } from './shader-includes';

/** The code of both stages. */
export interface ShaderStages {
  vertex: string;
  fragment: string;
}

/** Reads shader files and puts them together. */
export class ShaderCode {
  /** The functions shaders share: the line that asks for each, and its file. Add yours to use it in any shader. */
  static readonly includes: { [line: string]: string } = SHADER_INCLUDES;

  /** Asks for every shared function, so they are there when a shader needs them. */
  static prefetch(): void {
    for (const uri of Object.values(ShaderCode.includes)) void Resources.for().getShader(uri);
  }

  /** Both stages, with the functions they ask for in place. */
  static async read(vertexUri: string, fragUri: string): Promise<ShaderStages> {
    const resources = Resources.for();
    let [vertex, fragment] = [await resources.getShader(vertexUri), await resources.getShader(fragUri)];
    ShaderCode.warnOfHtml(vertex, vertexUri);
    ShaderCode.warnOfHtml(fragment, fragUri);
    for (const [line, uri] of Object.entries(ShaderCode.includes)) {
      if (!vertex.includes(line) && !fragment.includes(line)) continue;
      const text = await resources.getShader(uri);
      vertex = vertex.replaceAll(line, () => text);
      fragment = fragment.replaceAll(line, () => text);
    }
    return { vertex, fragment };
  }

  /**
   * Inserts `#define` lines after the `#version` line of a GLSL source.
   * @param source The source.
   * @param defines What to define (`SKINNED`, `LAYERS 4`).
   */
  static withDefines(source: string, defines: readonly string[]): string {
    if (!defines.length) return source;
    const lines = defines.map((d) => `#define ${d}`).join('\n') + '\n';
    const version = /^\s*#version[^\n]*\n/.exec(source);
    return version ? source.slice(0, version[0].length) + lines + source.slice(version[0].length) : lines + source;
  }

  /** A server's page for a file that is not there. */
  private static warnOfHtml(source: string, uri: string): void {
    if (source.trim().startsWith('<')) console.warn(`[Shader Warning] The source from ${uri} starts with '<'. It may be HTML.`);
  }
}
