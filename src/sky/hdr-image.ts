// Reads Radiance pictures (.hdr, RGBE): photographs of a whole sky that keep
// how much brighter than white its sun is.

/** A picture in linear red, green and blue, its first row at the top. */
export interface HdrPicture {
  width: number;
  height: number;
  data: Float32Array;
}

/** The brightest a channel can be in the GPU's packed floats. */
const MOST = 64000;

/** Reader of .hdr files. */
export class HdrImage {
  /** Whether a file starts as a Radiance picture. */
  static is(bytes: Uint8Array): boolean {
    return bytes[0] === 0x23 && bytes[1] === 0x3f;
  }

  /** Reads a file. Throws when it is not one, or is cut short. */
  static read(bytes: Uint8Array): HdrPicture {
    const { width, height, at } = HdrImage.header(bytes);
    const rgbe = new Uint8Array(width * 4), data = new Float32Array(width * height * 3);
    let from = at, out = 0;
    for (let y = 0; y < height; y++) {
      from = HdrImage.row(bytes, from, rgbe, width);
      for (let x = 0; x < width; x++) {
        const e = rgbe[x * 4 + 3], scale = e ? 2 ** (e - 136) : 0;
        for (let c = 0; c < 3; c++) data[out++] = Math.min(rgbe[x * 4 + c] * scale, MOST);
      }
    }
    return { width, height, data };
  }

  /** The same picture at half the size, each texel the mean of four. */
  static half({ width, height, data }: HdrPicture): HdrPicture {
    const w = width >> 1, h = height >> 1, out = new Float32Array(w * h * 3), row = width * 3;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        for (let c = 0; c < 3; c++) {
          const i = y * 2 * row + x * 6 + c;
          out[(y * w + x) * 3 + c] = (data[i] + data[i + 3] + data[i + row] + data[i + row + 3]) / 4;
        }
    return { width: w, height: h, data: out };
  }

  private static header(bytes: Uint8Array): { width: number; height: number; at: number } {
    if (!HdrImage.is(bytes)) throw new Error('Not a Radiance (.hdr) picture.');
    let at = 0;
    const line = () => {
      const from = at;
      while (at < bytes.length && bytes[at] !== 10) at++;
      return String.fromCharCode(...bytes.subarray(from, at++)).trim();
    };
    for (let text = line(); text; text = line()) {
      if (text.startsWith('FORMAT=') && text !== 'FORMAT=32-bit_rle_rgbe') throw new Error(`Unsupported .hdr format: ${text.slice(7)}`);
      if (at >= bytes.length) break;
    }
    const size = /^-Y (\d+) \+X (\d+)$/.exec(line()), height = Number(size?.[1]), width = Number(size?.[2]);
    if (!width || !height || width * height > 2 ** 28) throw new Error('Unsupported .hdr size or orientation.');
    return { width, height, at };
  }

  /** Reads a row into `out` and tells where the next one starts. */
  private static row(bytes: Uint8Array, at: number, out: Uint8Array, width: number): number {
    const packed = width >= 8 && width < 32768 && bytes[at] === 2 && bytes[at + 1] === 2 && bytes[at + 2] < 128;
    if (!packed) {
      if (at + width * 4 > bytes.length) throw new Error('The .hdr file is cut short.');
      out.set(bytes.subarray(at, at + width * 4));
      return at + width * 4;
    }
    at += 4;
    for (let c = 0; c < 4; c++)
      for (let x = 0; x < width; ) {
        const count = bytes[at++], same = count > 128, length = same ? count - 128 : count;
        if (!length || x + length > width || at + (same ? 1 : length) > bytes.length) throw new Error('The .hdr file is cut short or damaged.');
        for (let i = 0; i < length; i++) out[(x++) * 4 + c] = bytes[same ? at : at + i];
        at += same ? 1 : length;
      }
    return at;
  }
}
