import { GltfDocument } from './gltf-types';

/** GLB magic header ("glTF" in little-endian ASCII). */
const GLB_MAGIC = 0x46546c67;
const GLB_CHUNK_JSON = 0x4e4f534a;
const GLB_CHUNK_BIN = 0x004e4942;

/** Result of reading a GLB binary container or a standalone .gltf JSON file. */
export interface GltfReadResult {
  doc: GltfDocument;
  bin?: Uint8Array;
}

/** Decoded bytes and MIME type from a `data:` URI. */
export interface DecodedDataUri {
  bytes: Uint8Array;
  mimeType: string;
}

/** Reads and detects glTF 2.0 (.gltf JSON and .glb binary) payloads. */
export class GltfReader {
  /**
   * Checks whether `buffer` starts with the GLB binary magic (`glTF`) and version 2.
   * @param buffer Raw file bytes.
   */
  static isGlb(buffer: ArrayBuffer): boolean {
    if (buffer.byteLength < 12) return false;
    const view = new DataView(buffer);
    return view.getUint32(0, true) === GLB_MAGIC && view.getUint32(4, true) === 2;
  }

  /**
   * Checks whether `buffer` looks like a UTF-8 glTF 2.0 JSON document.
   * @param buffer Raw file bytes.
   */
  static isGltf(buffer: ArrayBuffer): boolean {
    if (buffer.byteLength < 16) return false;
    const headLen = Math.min(buffer.byteLength, 2048);
    const head = new TextDecoder('utf-8').decode(new Uint8Array(buffer, 0, headLen)).trimStart();
    if (!head.startsWith('{')) return false;
    return /"asset"\s*:/.test(head) && /"version"\s*:\s*"2(\.\d+)?"/.test(head);
  }

  /**
   * Checks whether `buffer` is either a GLB binary container or a glTF 2.0 JSON file.
   * @param buffer Raw file bytes.
   */
  static isGltfOrGlb(buffer: ArrayBuffer): boolean {
    return GltfReader.isGlb(buffer) || GltfReader.isGltf(buffer);
  }

  /**
   * Extracts the glTF JSON document and optional binary chunk from `buffer`.
   * @param buffer Raw `.glb` or `.gltf` bytes.
   */
  static read(buffer: ArrayBuffer): GltfReadResult {
    if (GltfReader.isGlb(buffer)) {
      return GltfReader.readGlb(buffer);
    }
    const text = new TextDecoder('utf-8').decode(buffer);
    const doc = JSON.parse(text) as GltfDocument;
    GltfReader.validateVersion(doc);
    return { doc };
  }

  /**
   * Decodes a `data:<mime>;base64,...` URI into raw bytes.
   * Returns null if `uri` is not a base64 data URI.
   */
  static decodeDataUri(uri: string): DecodedDataUri | null {
    if (!uri.startsWith('data:')) return null;
    const comma = uri.indexOf(',');
    if (comma < 0) return null;
    const header = uri.slice(5, comma);
    const body = uri.slice(comma + 1);
    const isBase64 = header.endsWith(';base64');
    const mimeType = (isBase64 ? header.slice(0, -7) : header) || 'application/octet-stream';
    if (!isBase64) {
      return { bytes: new TextEncoder().encode(decodeURIComponent(body)), mimeType };
    }
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { bytes, mimeType };
  }

  private static readGlb(buffer: ArrayBuffer): GltfReadResult {
    const view = new DataView(buffer);
    const version = view.getUint32(4, true);
    if (version !== 2) {
      throw new Error(`Unsupported GLB version ${version} (expected 2).`);
    }
    const totalLength = Math.min(view.getUint32(8, true), buffer.byteLength);
    let offset = 12;
    let doc: GltfDocument | undefined;
    let bin: Uint8Array | undefined;

    while (offset + 8 <= totalLength) {
      const chunkLength = view.getUint32(offset, true);
      const chunkType = view.getUint32(offset + 4, true);
      const chunkStart = offset + 8;
      const chunkEnd = Math.min(chunkStart + chunkLength, totalLength);

      if (chunkType === GLB_CHUNK_JSON && !doc) {
        const jsonBytes = new Uint8Array(buffer, chunkStart, chunkEnd - chunkStart);
        doc = JSON.parse(new TextDecoder('utf-8').decode(jsonBytes)) as GltfDocument;
      } else if (chunkType === GLB_CHUNK_BIN && !bin) {
        bin = new Uint8Array(buffer, chunkStart, chunkEnd - chunkStart);
      }
      offset = chunkStart + chunkLength;
    }

    if (!doc) {
      throw new Error('GLB file is missing its JSON chunk.');
    }
    GltfReader.validateVersion(doc);
    return { doc, bin };
  }

  private static validateVersion(doc: GltfDocument): void {
    const ver = doc?.asset?.version;
    if (!ver || !ver.startsWith('2.')) {
      throw new Error(`Unsupported glTF version "${ver ?? 'unknown'}" (expected 2.x).`);
    }
  }
}
