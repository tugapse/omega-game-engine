import { mat4, quat, vec3 } from 'gl-matrix';
import { MeshData } from '../mesh';
import { AnimationClip } from '../../animation/animation-clip';

/**
 * Mesh data with skinning: for every vertex, 4 joint indices (into the
 * skin's joint list) and their 4 weights, which sum to 1.
 * @extends MeshData
 */
export class SkinnedMeshData extends MeshData {
  /** Joint indices for skinning weights. */
  public joints: Uint16Array = new Uint16Array(0);
  /** Skinning weights corresponding to the joints. */
  public weights: Float32Array = new Float32Array(0);
}

/**
 * A node of an imported model: becomes an entity when the model is placed.
 * @interface
 */
export interface ModelNode {
  /** The name of the node. */
  name: string;
  /** Index of the parent node, -1 for the top level. */
  parent: number;
  /** Translation vector of the node. */
  translation: vec3;
  /** Rotation quaternion of the node. */
  rotation: quat;
  /** Scale vector of the node. */
  scale: vec3;
  /** Index in `ModelData.meshes`. Optional. */
  mesh?: number;
  /** Index in `ModelData.skins` (with `mesh`, a skinned mesh). Optional. */
  skin?: number;
  /** Index in `ModelData.materials`. Optional. */
  material?: number;
}

/**
 * The bones of a skinned mesh and their bind pose.
 * @interface
 */
export interface ModelSkin {
  /** Node indices of the bones, in the order the mesh's joint indices use. */
  joints: number[];
  /** One inverse bind matrix per joint: mesh space to bone space at bind time. */
  inverseBindMatrices: mat4[];
}

/**
 * Defines the material properties for a model part.
 * @interface
 */
export interface ModelMaterial {
  /** The name of the material. */
  name: string;
  /** The base color of the material (RGBA). */
  color: [number, number, number, number];
  /** Image index in `ModelData.images` for the albedo map. Optional. */
  albedo?: number;
  /** Image index in `ModelData.images` for the normal map. Optional. */
  normal?: number;
  /** Image index in `ModelData.images` for the specular map. Optional. */
  specular?: number;
  /** Image index in `ModelData.images` for the emissive map. Optional. */
  emissive?: number;
}

/**
 * An image used by the model's materials: embedded in the file (`data`, as
 * in FBX) or a separate file next to it (`path`, relative, as in COLLADA).
 * @interface
 */
export interface ModelImage {
  /** The name of the image. */
  name: string;
  /** The MIME type of the image. */
  mimeType: string;
  /** Binary data of the image if embedded. Optional. */
  data?: Uint8Array;
  /** Path of an external image file, relative to the model file. Optional. */
  path?: string;
}

/**
 * Everything read from a model file (FBX, glTF), shared by every placed
 * copy of the model. Parts are addressed by URI fragments:
 * `<model uri>#mesh/0`, `#anim/0`, `#image/2`.
 * @interface
 */
export interface ModelData {
  /** Array of model nodes defining the scene hierarchy. */
  nodes: ModelNode[];
  /** Array of mesh data structures. */
  meshes: MeshData[];
  /** Array of skinning definitions. */
  skins: ModelSkin[];
  /** Array of animation clips. */
  clips: AnimationClip[];
  /** Array of material definitions. */
  materials: ModelMaterial[];
  /** Array of image assets. */
  images: ModelImage[];
  /** Scale factor to convert file units into metres (e.g., 0.01 for centimetres). */
  unitScale: number;
}

/**
 * The kinds of model parts a URI fragment can name.
 * @type {('mesh' | 'skin' | 'anim' | 'image')}
 */
export type ModelPartKind = 'mesh' | 'skin' | 'anim' | 'image';

/**
 * Splits a model URI fragment (e.g., `asset://id#mesh/0`) into the base model URI,
 * the part kind, and the index.
 * @param {string} uri The full URI string containing the fragment.
 * @returns {{ modelUri: string; kind: ModelPartKind; index: number } | null} An object containing the parsed parts, or null if the format is invalid.
 */
export function parseModelPartUri(uri: string): { modelUri: string; kind: ModelPartKind; index: number } | null {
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
export function modelPartUri(modelUri: string, kind: ModelPartKind, index: number): string {
  return `${modelUri}#${kind}/${index}`;
}