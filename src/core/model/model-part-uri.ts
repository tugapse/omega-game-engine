import { ModelPartKind } from './model-data';

/**
 * The address of a part of a model: `<model>#<kind>/<index>`.
 * Manages the construction and parsing of URI fragments that point to specific parts
 * within a larger model asset.
 */
export class ModelPartUri {
  /**
   * Splits a model URI fragment (e.g., `asset://id#mesh/0`) into the base model URI,
   * the part kind, and the index.
   * @param {string} uri The full URI string containing the fragment.
   * @returns {{ modelUri: string; kind: ModelPartKind; index: number } | null} An object containing the parsed parts, or null if the format is invalid.
   */
  static parse(uri: string): { modelUri: string; kind: ModelPartKind; index: number } | null {
    const hash = uri.indexOf('#');
    if (hash < 0) return null;
    const match = /^(mesh|skin|anim|image)\/(\d+)$/.exec(uri.slice(hash + 1));
    if (!match) return null;
    return { modelUri: uri.slice(0, hash), kind: match[1] as ModelPartKind, index: Number(match[2]) };
  }

  /**
   * Constructs a full model URI fragment string from a base model URI, a part kind, and an index.
   * @param {string} modelUri The base URI of the model asset.
   * @param {ModelPartKind} kind The type of model part (mesh, skin, anim, image).
   * @param {number} index The index of the specific part.
   * @returns {string} The complete URI fragment string.
   */
  static of(modelUri: string, kind: ModelPartKind, index: number): string {
    return `${modelUri}#${kind}/${index}`;
  }
}