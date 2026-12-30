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
 *   …  vertex block     Float32, interleaved: pos3 normal3 uv2 extra4 (12 floats)
 *   …  index block      Uint16 when every mesh fits, otherwise Uint32
 *   …  textures         bytes of images, PNG or WebP (uv v = 0 is the image's first row: do not flip it on upload)
 *
 * Every offset in the header is in bytes from the start of the file and a
 * multiple of 4, so the blocks are read as views without copies.
 */

export const PROP_BIN_MAGIC = 'OPRP';
export const PROP_BIN_VERSION = 1;
export const PROP_VERTEX_FLOATS = 12;

/** One mesh: a variant at a level of detail. Its indices start at 0 (its first vertex). */
export interface PropBinMesh {
  variant: number;
  lod: number;
  /** First vertex in the vertex block. */
  firstVertex: number;
  vertexCount: number;
  /** First index in the index block. */
  firstIndex: number;
  indexCount: number;
}

/** A texture stored in the file. */
export interface PropBinTexture {
  offset: number;
  length: number;
  mime: string;
  width: number;
  height: number;
}

/** The header of a baked prop. */
export interface PropBinHeader {
  category: 'tree' | 'grass' | 'stone' | 'rock';
  footprint: { height: number; radius: number; trunk: number; sink: number };
  /** `hull`: the convex hull of the simplest mesh. */
  collision: { kind: 'none' | 'trunk' | 'sphere' | 'hull'; radius: number; minSize: number };
  wind: 'none' | 'grass' | 'tree';
  shadows: boolean;
  /** Draw both sides of every triangle (blades, leaves). */
  doubleSided: boolean;
  /** Texels with alpha below this are not drawn (leaf cards); 0 (or absent): opaque. */
  alphaCutoff?: number;
  /** The uvs go past the top and bottom of the textures, which repeat there (bark up a tree); absent: they end at their edges. */
  repeatsUp?: boolean;
  /**
   * Height in metres at size 1; absent: the terrain's own (`PROP_METRES`, the grass's `height`, the size of
   * the outcrop). Grass with it is drawn as the terrain's blades are: on the slope and in the colour of its ground.
   */
  metres?: number;
  /** The average colour of grass (sRGB, 0 to 1), for the short grass around it. */
  tint?: [number, number, number];
  /** Start distance (metres) of levels of detail 1… */
  lod: number[];
  variants: number;
  levels: number;
  vertexFloats: number;
  vertices: { offset: number; count: number };
  indices: { offset: number; count: number; type: 'u16' | 'u32' };
  /** The normal map (tangent space, green up, same uvs as the albedo) is absent when the prop has none. */
  textures: { albedo?: PropBinTexture; normal?: PropBinTexture };
  meshes: PropBinMesh[];
}

/** A baked prop, read. Arrays are views into the file's bytes. */
export interface PropBin {
  header: PropBinHeader;
  /** The whole vertex block. */
  vertices: Float32Array;
  /** The whole index block. */
  indices: Uint16Array | Uint32Array;
  /**
   * The vertices and indices of a variant at a level of detail.
   * @returns Views, or null when the file has no such mesh.
   */
  mesh(variant: number, lod: number): { vertices: Float32Array; indices: Uint16Array | Uint32Array } | null;
  /** The bytes of a texture (an image file), or null. */
  texture(name: 'albedo' | 'normal'): Uint8Array | null;
}

/** The file is not a baked prop, is damaged, or is newer than this reader. */
export class PropBinError extends Error {}

/** Reads a baked prop's file. */
export class PropBinFile {
  /**
   * Reads a baked prop.
   * @param data The file's bytes.
   * @returns The prop.
   * @throws PropBinError when the bytes are not a prop this reader understands.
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

