/** Packs the painted masks and holes to save them. */
export class TerrainBytes {
  /**
   * Packs a 2D array of hole presence (1 for hole, 0 otherwise) into a compact Uint8Array bitmask.
   * @param cells An array where each element represents a cell (1 if hole, 0 otherwise).
   * @returns A Uint8Array containing the packed bits.
   */
  static packHoles(cells: Uint8Array): Uint8Array {
    const out = new Uint8Array(Math.ceil(cells.length / 8));
    for (let i = 0; i < cells.length; i++) if (cells[i] === 1) out[i >> 3] |= 1 << (i & 7);
    return out;
  }

  /**
   * Unpacks a compact Uint8Array bitmask back into a 1D array representing hole presence per cell.
   * @param bits The packed Uint8Array.
   * @param count The total number of cells represented by the mask.
   * @returns A Uint8Array where each element is 1 if a hole exists at that cell, 0 otherwise.
   */
  static unpackHoles(bits: Uint8Array, count: number): Uint8Array {
    const out = new Uint8Array(count);
    for (let i = 0; i < count; i++) out[i] = (bits[i >> 3] >> (i & 7)) & 1;
    return out;
  }

  /**
   * Converts a Uint8Array of bytes into a Base64 encoded string.
   * @param bytes The byte array to encode.
   * @returns The Base64 string representation.
   */
  static toBase64(bytes: Uint8Array): string {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }

  /**
   * Converts a Base64 encoded string back into a Uint8Array of bytes.
   * @param text The Base64 string.
   * @returns The decoded Uint8Array.
   */
  static fromBase64(text: string): Uint8Array {
    const s = atob(text);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  /**
   * Compares two hole masks (Uint8Array or null) for equality.
   * @param a The first hole mask.
   * @param b The second hole mask.
   * @returns True if both are null or if they contain identical bit patterns.
   */
  static same(a: Uint8Array | null, b: Uint8Array | null): boolean {
    if (!a || !b) return !a && !b;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
}
