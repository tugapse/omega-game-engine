/**
 * Minimal glTF 2.0 JSON schema interfaces used by the glTF / GLB parser.
 * Follows the Khronos glTF 2.0 specification.
 */

export const GLTF_COMPONENT_BYTE = 5120;
export const GLTF_COMPONENT_UNSIGNED_BYTE = 5121;
export const GLTF_COMPONENT_SHORT = 5122;
export const GLTF_COMPONENT_UNSIGNED_SHORT = 5123;
export const GLTF_COMPONENT_UNSIGNED_INT = 5125;
export const GLTF_COMPONENT_FLOAT = 5126;

export const GLTF_MODE_TRIANGLES = 4;

export type GltfAccessorType = 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4' | 'MAT2' | 'MAT3' | 'MAT4';

export interface GltfAsset {
  version: string;
  generator?: string;
  minVersion?: string;
}

export interface GltfBuffer {
  uri?: string;
  byteLength: number;
  name?: string;
}

export interface GltfBufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  target?: number;
  name?: string;
}

export interface GltfAccessorSparseIndices {
  bufferView: number;
  byteOffset?: number;
  componentType: number;
}

export interface GltfAccessorSparseValues {
  bufferView: number;
  byteOffset?: number;
}

export interface GltfAccessorSparse {
  count: number;
  indices: GltfAccessorSparseIndices;
  values: GltfAccessorSparseValues;
}

export interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  normalized?: boolean;
  count: number;
  type: GltfAccessorType;
  max?: number[];
  min?: number[];
  sparse?: GltfAccessorSparse;
  name?: string;
}

export interface GltfTextureInfo {
  index: number;
  texCoord?: number;
}

export interface GltfNormalTextureInfo extends GltfTextureInfo {
  scale?: number;
}

export interface GltfOcclusionTextureInfo extends GltfTextureInfo {
  strength?: number;
}

export interface GltfPbrMetallicRoughness {
  baseColorFactor?: [number, number, number, number];
  baseColorTexture?: GltfTextureInfo;
  metallicFactor?: number;
  roughnessFactor?: number;
  metallicRoughnessTexture?: GltfTextureInfo;
}

export interface GltfMaterial {
  name?: string;
  pbrMetallicRoughness?: GltfPbrMetallicRoughness;
  normalTexture?: GltfNormalTextureInfo;
  occlusionTexture?: GltfOcclusionTextureInfo;
  emissiveTexture?: GltfTextureInfo;
  emissiveFactor?: [number, number, number];
  extensions?: { KHR_materials_emissive_strength?: { emissiveStrength?: number } };
  alphaMode?: 'OPAQUE' | 'MASK' | 'BLEND';
  alphaCutoff?: number;
  doubleSided?: boolean;
}

/** How a texture is read; without a wrap it repeats. */
export interface GltfSampler {
  wrapS?: number;
  wrapT?: number;
}

export interface GltfTexture {
  sampler?: number;
  source?: number;
  name?: string;
}

export interface GltfImage {
  uri?: string;
  mimeType?: string;
  bufferView?: number;
  name?: string;
}

export interface GltfPrimitive {
  attributes: Record<string, number>;
  indices?: number;
  material?: number;
  mode?: number;
}

export interface GltfMesh {
  name?: string;
  primitives: GltfPrimitive[];
}

export interface GltfNode {
  name?: string;
  children?: number[];
  mesh?: number;
  skin?: number;
  matrix?: number[];
  translation?: [number, number, number];
  rotation?: [number, number, number, number];
  scale?: [number, number, number];
}

export interface GltfScene {
  name?: string;
  nodes?: number[];
}

export interface GltfSkin {
  name?: string;
  inverseBindMatrices?: number;
  skeleton?: number;
  joints: number[];
}

export interface GltfAnimationSampler {
  input: number;
  output: number;
  interpolation?: 'LINEAR' | 'STEP' | 'CUBICSPLINE';
}

export interface GltfAnimationChannelTarget {
  node?: number;
  path: 'translation' | 'rotation' | 'scale' | 'weights';
}

export interface GltfAnimationChannel {
  sampler: number;
  target: GltfAnimationChannelTarget;
}

export interface GltfAnimation {
  name?: string;
  channels: GltfAnimationChannel[];
  samplers: GltfAnimationSampler[];
}

export interface GltfDocument {
  asset: GltfAsset;
  scene?: number;
  scenes?: GltfScene[];
  nodes?: GltfNode[];
  meshes?: GltfMesh[];
  materials?: GltfMaterial[];
  textures?: GltfTexture[];
  samplers?: GltfSampler[];
  images?: GltfImage[];
  accessors?: GltfAccessor[];
  bufferViews?: GltfBufferView[];
  buffers?: GltfBuffer[];
  skins?: GltfSkin[];
  animations?: GltfAnimation[];
}
