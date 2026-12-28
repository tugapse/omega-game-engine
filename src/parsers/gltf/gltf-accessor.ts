import { mat4, vec2, vec3, vec4 } from 'gl-matrix';
import {
  GLTF_COMPONENT_BYTE,
  GLTF_COMPONENT_FLOAT,
  GLTF_COMPONENT_SHORT,
  GLTF_COMPONENT_UNSIGNED_BYTE,
  GLTF_COMPONENT_UNSIGNED_INT,
  GLTF_COMPONENT_UNSIGNED_SHORT,
  GltfAccessor,
  GltfAccessorType,
  GltfDocument,
} from './gltf-types';

const TYPE_COMPONENTS: Record<GltfAccessorType, number> = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16,
};

const COMPONENT_BYTES: Record<number, number> = {
  [GLTF_COMPONENT_BYTE]: 1,
  [GLTF_COMPONENT_UNSIGNED_BYTE]: 1,
  [GLTF_COMPONENT_SHORT]: 2,
  [GLTF_COMPONENT_UNSIGNED_SHORT]: 2,
  [GLTF_COMPONENT_UNSIGNED_INT]: 4,
  [GLTF_COMPONENT_FLOAT]: 4,
};

/**
 * Decodes glTF 2.0 accessors and bufferViews into numeric arrays and gl-matrix vectors.
 */
export class GltfAccessorReader {
  constructor(
    private readonly doc: GltfDocument,
    private readonly buffers: (Uint8Array | undefined)[],
  ) {}

  /** Returns the raw byte slice for a bufferView index, or undefined if missing. */
  readBufferView(index: number): Uint8Array | undefined {
    const view = this.doc.bufferViews?.[index];
    if (!view) return undefined;
    const buf = this.buffers[view.buffer];
    if (!buf) return undefined;
    const start = view.byteOffset ?? 0;
    return buf.subarray(start, start + view.byteLength);
  }

  /** Reads an accessor as a flat Float32Array (handling strides, normalization, and sparse overrides). */
  readFloat32(accessorIndex: number): Float32Array {
    const accessor = this.doc.accessors?.[accessorIndex];
    if (!accessor) return new Float32Array(0);
    const numComponents = TYPE_COMPONENTS[accessor.type];
    const total = accessor.count * numComponents;
    const out = new Float32Array(total);

    if (accessor.bufferView !== undefined) {
      this.fillFromBufferView(accessor, numComponents, out);
    }
    if (accessor.sparse) {
      this.applySparse(accessor, numComponents, out);
    }
    return out;
  }

  /** Reads a SCALAR accessor as an integer array (e.g., triangle indices). */
  readIndices(accessorIndex: number): number[] {
    const accessor = this.doc.accessors?.[accessorIndex];
    if (!accessor || accessor.bufferView === undefined) return [];
    const view = this.doc.bufferViews?.[accessor.bufferView];
    if (!view) return [];
    const buf = this.buffers[view.buffer];
    if (!buf) return [];

    const compBytes = COMPONENT_BYTES[accessor.componentType];
    if (!compBytes) return [];
    const stride = view.byteStride && view.byteStride > 0 ? view.byteStride : compBytes;
    const baseOffset = buf.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const dv = new DataView(buf.buffer);
    const out = new Array<number>(accessor.count);

    for (let i = 0; i < accessor.count; i++) {
      out[i] = GltfAccessorReader.readComponent(dv, baseOffset + i * stride, accessor.componentType, false);
    }
    return out;
  }

  /** Reads a VEC2 accessor as an array of `vec2`. */
  readVec2(accessorIndex: number): vec2[] {
    const data = this.readFloat32(accessorIndex);
    const count = Math.floor(data.length / 2);
    const out = new Array<vec2>(count);
    for (let i = 0; i < count; i++) {
      out[i] = vec2.fromValues(data[i * 2], data[i * 2 + 1]);
    }
    return out;
  }

  /** Reads a VEC3 accessor as an array of `vec3`. */
  readVec3(accessorIndex: number): vec3[] {
    const data = this.readFloat32(accessorIndex);
    const count = Math.floor(data.length / 3);
    const out = new Array<vec3>(count);
    for (let i = 0; i < count; i++) {
      out[i] = vec3.fromValues(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
    }
    return out;
  }

  /** Reads a COLOR_0 accessor (VEC3 or VEC4, floats or normalized integers) as an array of `vec4`; alpha 1 when it has none. */
  readColors(accessorIndex: number): vec4[] {
    const size = this.doc.accessors?.[accessorIndex]?.type === 'VEC3' ? 3 : 4;
    const data = this.readFloat32(accessorIndex);
    return Array.from({ length: Math.floor(data.length / size) }, (_, i) =>
      vec4.fromValues(data[i * size], data[i * size + 1], data[i * size + 2], size === 4 ? data[i * size + 3] : 1));
  }

  /** Reads a MAT4 accessor as an array of `mat4` (glTF column-major matches gl-matrix). */
  readMat4(accessorIndex: number): mat4[] {
    const data = this.readFloat32(accessorIndex);
    const count = Math.floor(data.length / 16);
    const out = new Array<mat4>(count);
    for (let i = 0; i < count; i++) {
      const m = mat4.create();
      const base = i * 16;
      for (let k = 0; k < 16; k++) m[k] = data[base + k];
      out[i] = m;
    }
    return out;
  }

  /** Reads a JOINTS_0 VEC4 accessor as a flat Uint16Array. */
  readJoints(accessorIndex: number): Uint16Array {
    const data = this.readFloat32(accessorIndex);
    const out = new Uint16Array(data.length);
    for (let i = 0; i < data.length; i++) out[i] = data[i];
    return out;
  }

  private fillFromBufferView(accessor: GltfAccessor, numComponents: number, out: Float32Array): void {
    const view = this.doc.bufferViews?.[accessor.bufferView!];
    if (!view) return;
    const buf = this.buffers[view.buffer];
    if (!buf) return;

    const compBytes = COMPONENT_BYTES[accessor.componentType];
    if (!compBytes) return;
    const elemBytes = compBytes * numComponents;
    const stride = view.byteStride && view.byteStride > 0 ? view.byteStride : elemBytes;
    const baseOffset = buf.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const dv = new DataView(buf.buffer);
    const normalized = !!accessor.normalized;

    for (let i = 0; i < accessor.count; i++) {
      const elemOffset = baseOffset + i * stride;
      const dst = i * numComponents;
      for (let c = 0; c < numComponents; c++) {
        out[dst + c] = GltfAccessorReader.readComponent(
          dv,
          elemOffset + c * compBytes,
          accessor.componentType,
          normalized,
        );
      }
    }
  }

  private applySparse(accessor: GltfAccessor, numComponents: number, out: Float32Array): void {
    const sparse = accessor.sparse;
    if (!sparse || sparse.count <= 0) return;

    const idxView = this.doc.bufferViews?.[sparse.indices.bufferView];
    const valView = this.doc.bufferViews?.[sparse.values.bufferView];
    if (!idxView || !valView) return;
    const idxBuf = this.buffers[idxView.buffer];
    const valBuf = this.buffers[valView.buffer];
    if (!idxBuf || !valBuf) return;

    const idxCompBytes = COMPONENT_BYTES[sparse.indices.componentType];
    const valCompBytes = COMPONENT_BYTES[accessor.componentType];
    if (!idxCompBytes || !valCompBytes) return;

    const idxBase = idxBuf.byteOffset + (idxView.byteOffset ?? 0) + (sparse.indices.byteOffset ?? 0);
    const valBase = valBuf.byteOffset + (valView.byteOffset ?? 0) + (sparse.values.byteOffset ?? 0);
    const idxDv = new DataView(idxBuf.buffer);
    const valDv = new DataView(valBuf.buffer);
    const normalized = !!accessor.normalized;

    for (let s = 0; s < sparse.count; s++) {
      const targetIndex = GltfAccessorReader.readComponent(idxDv, idxBase + s * idxCompBytes, sparse.indices.componentType, false);
      if (targetIndex < 0 || targetIndex >= accessor.count) continue;
      const dst = targetIndex * numComponents;
      const src = valBase + s * numComponents * valCompBytes;
      for (let c = 0; c < numComponents; c++) {
        out[dst + c] = GltfAccessorReader.readComponent(
          valDv,
          src + c * valCompBytes,
          accessor.componentType,
          normalized,
        );
      }
    }
  }

  private static readComponent(dv: DataView, byteOffset: number, componentType: number, normalized: boolean): number {
    switch (componentType) {
      case GLTF_COMPONENT_FLOAT:
        return dv.getFloat32(byteOffset, true);
      case GLTF_COMPONENT_UNSIGNED_BYTE: {
        const v = dv.getUint8(byteOffset);
        return normalized ? v / 255 : v;
      }
      case GLTF_COMPONENT_BYTE: {
        const v = dv.getInt8(byteOffset);
        return normalized ? Math.max(v / 127, -1) : v;
      }
      case GLTF_COMPONENT_UNSIGNED_SHORT: {
        const v = dv.getUint16(byteOffset, true);
        return normalized ? v / 65535 : v;
      }
      case GLTF_COMPONENT_SHORT: {
        const v = dv.getInt16(byteOffset, true);
        return normalized ? Math.max(v / 32767, -1) : v;
      }
      case GLTF_COMPONENT_UNSIGNED_INT:
        return dv.getUint32(byteOffset, true);
      default:
        return 0;
    }
  }
}
