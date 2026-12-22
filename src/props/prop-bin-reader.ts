/**
 * Reads a baked prop (.prop.bin), as the Omega editor bakes it. A copy of the
 * editor's reader (src/editor/scene/props/format/prop-bin-reader.ts): keep them the same.
 *
 * File layout (little-endian):
 *
 *   0  "OPRP"           magic
 *   4  u32              format version
 *   8  u32              header length in bytes
 *   12 header           UTF-8 JSON, padded with spaces to a multiple of 4
 *   ...  vertex block     Float32, interleaved: pos3 normal3 uv2 extra4 (12 floats)
 *   ...  index block      Uint16 when every mesh fits, otherwise Uint32
 *   ...  textures         PNG bytes (uv v = 0 is the image's first row: do not flip it on upload)
 *
 * Every offset in the header is in bytes from the start of the file and a
 * multiple of 4, so the blocks are read as views without copies.
 */

/**
 * The magic string identifying a baked prop file.
 * @type {string}
 */
export const PROP_BIN_MAGIC = 'OPRP';
/**
 * The current supported format version for baked props.
 * @type {number}
 */
export const PROP_BIN_VERSION = 1;
/**
 * The number of floats per vertex in the vertex block (pos3 normal3 uv2 extra4).
 * @type {number}
 */
export const PROP_VERTEX_FLOATS = 12;

/**
 * One mesh: a variant at a level of detail. Its indices start at 0 (its first vertex).
 * @interface
 */
export interface PropBinMesh {
  /** The variant identifier for this mesh. */
  variant: number;
  /** The level of detail identifier for this mesh. */
  lod: number;
  /** First vertex in the vertex block. */
  firstVertex: number;
  /** The number of vertices in this mesh. */
  vertexCount: number;
  /** First index in the index block. */
  firstIndex: number;
  /** The number of indices in this mesh. */
  indexCount: number;
}

/**
 * A texture stored in the file.
 * @interface
 */
export interface PropBinTexture {
  /** Byte offset of the texture data within the file. */
  offset: number;
  /** Length of the texture data in bytes. */
  length: number;
  /** MIME type of the texture (e.g., 'image/png'). */
  mime: string;
  /** Width of the texture in pixels. */
  width: number;
  /** Height of the texture in pixels. */
  height: number;
}

/**
 * The header of a baked prop, containing metadata and block offsets.
 * @interface
 */
export interface PropBinHeader {
  /** The category of the prop (e.g., 'tree', 'grass'). */
  category: 'tree' | 'grass' | 'stone' | 'rock';
  /** Physical footprint dimensions of the prop. */
  footprint: { height: number; radius: number; trunk: number; sink: number };
  /** Collision properties of the prop. */
  collision: { kind: 'none' | 'trunk' | 'sphere'; radius: number; minSize: number };
  /** Wind interaction type. */
  wind: 'none' | 'grass' | 'tree';
  /** Whether the prop casts shadows. */
  shadows: boolean;
  /** Whether both sides of every triangle should be drawn (e.g., for leaves). */
  doubleSided: boolean;
  /** Texels with alpha below this value are not drawn (leaf cards); 0 (or absent): opaque. */
  alphaCutoff?: number;
  /** Start distance (metres) for each level of detail 1... */
  lod: number[];
  /** Total number of variants available for this prop. */
  variants: number;
  /** Total number of levels of detail available for this prop. */
  levels: number;
  /** The number of floats per vertex, must match PROP_VERTEX_FLOATS. */
  vertexFloats: number;
  /** Offset and count for the entire vertex block. */
  vertices: { offset: number; count: number };
  /** Offset, count, and type ('u16' or 'u32') for the entire index block. */
  indices: { offset: number; count: number; type: 'u16' | 'u32' };
  /** Texture definitions (albedo and normal map). */
  textures: { albedo?: PropBinTexture; normal?: PropBinTexture };
  /** List of all defined meshes for this prop. */
  meshes: PropBinMesh[];
}

/**
 * A baked prop, fully loaded and ready for use. Arrays are views into the file's bytes.
 * @interface
 */
export interface PropBin {
  /** The parsed header metadata of the prop. */
  header: PropBinHeader;
  /** The entire vertex block data as a Float32Array. */
  vertices: Float32Array;
  /** The entire index block data as a Uint16Array or Uint32Array. */
  indices: Uint16Array | Uint32Array;
  /**
   * Retrieves the vertices and indices for a specific mesh variant and LOD.
   * @param variant The variant number.
   * @param lod The level of detail number.
   * @returns Views of the vertices and indices, or null if the mesh does not exist.
   */
  mesh(variant: number, lod: number): { vertices: Float32Array; indices: Uint16Array | Uint32Array } | null;
  /**
   * Retrieves the raw byte data for a specified texture.
   * @param name The name of the texture ('albedo' or 'normal').
   * @returns The texture data as a Uint8Array, or null if the texture is not present.
   */
  texture(name: 'albedo' | 'normal'): Uint8Array | null;
}

/**
 * Error class thrown when the file is not a valid baked prop, is damaged, or is newer than this reader.
 * @extends Error
 */
export class PropBinError extends Error {}

/**
 * Handles the reading and parsing of a baked prop file (.prop.bin).
 * @class
 */
export class PropBinFile {
  /**
   * Reads a baked prop from raw byte data.
   * @param data The file's bytes, provided as ArrayBuffer or Uint8Array.
   * @returns The fully constructed PropBin object.
   * @throws PropBinError when the bytes are not a prop this reader understands or if parsing fails.
   */
  static read(data: ArrayBuffer | Uint8Array): PropBin {
    let bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    // Views need the blocks aligned to 4 in their buffer: copy when the input is not.
    if (bytes.byteOffset % 4 !== 0) bytes = bytes.slice();
    if (bytes.byteLength < 12) throw new PropBinError('Too short for a baked prop.');
    const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    if (magic !== PROP_BIN_MAGIC) throw new PropBinError('Not a baked prop.');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const version = view.getUint32(4, true);
    if (version > PROP_BIN_VERSION) throw new PropBinError(`Baked prop version ${version} is newer than this reader.`);
    const headerLength = view.getUint32(8, true);
    if (12 + headerLength > bytes.byteLength) throw new PropBinError('The header runs past the end of the file.');
    let header: PropBinHeader;
    try {
      header = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + headerLength)));
    } catch {
      throw new PropBinError('The header is not valid JSON.');
    }
    if (header.vertexFloats !== PROP_VERTEX_FLOATS) throw new PropBinError(`Unknown vertex format (${header.vertexFloats} floats).`);

    const block = (offset: number, byteLength: number): void => {
      if (offset % 4 !== 0 || offset < 12 || offset + byteLength > bytes.byteLength) throw new PropBinError('A block lies outside the file.');
    };
    block(header.vertices.offset, header.vertices.count * 4);
    const indexSize = header.indices.type === 'u16' ? 2 : 4;
    block(header.indices.offset, header.indices.count * indexSize);
    const vertices = new Float32Array(bytes.buffer, bytes.byteOffset + header.vertices.offset, header.vertices.count);
    const indices = header.indices.type === 'u16'
      ? new Uint16Array(bytes.buffer, bytes.byteOffset + header.indices.offset, header.indices.count)
      : new Uint32Array(bytes.buffer, bytes.byteOffset + header.indices.offset, header.indices.count);
    const vertexTotal = header.vertices.count / PROP_VERTEX_FLOATS;
    for (const m of header.meshes) {
      if (m.firstVertex + m.vertexCount > vertexTotal || m.firstIndex + m.indexCount > header.indices.count) {
        throw new PropBinError('A mesh lies outside its blocks.');
      }
    }

    return {
      header,
      vertices,
      indices,
      mesh(variant, lod) {
        const m = header.meshes.find((x) => x.variant === variant && x.lod === lod);
        if (!m) return null;
        return {
          vertices: vertices.subarray(m.firstVertex * PROP_VERTEX_FLOATS, (m.firstVertex + m.vertexCount) * PROP_VERTEX_FLOATS),
          indices: indices.subarray(m.firstIndex, m.firstIndex + m.indexCount),
        };
      },
      texture(name) {
        const t = header.textures[name];
        if (!t || t.offset + t.length > bytes.byteLength) return null;
        return bytes.subarray(t.offset, t.offset + t.length);
      },
    };
  }
}