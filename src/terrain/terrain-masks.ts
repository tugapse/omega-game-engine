// Writes the painted masks of a chunk in few characters. They have four bytes a texel and are
// the same over large areas: each channel is written by itself, its repeated bytes as a count (PackBits).
import { TerrainBytes } from './terrain-bytes';

/** What a packed mask starts with. Base64 has no colon, so masks saved plain are told apart. */
const PACKED = 'rle:';
const CHANNELS = 4;
/** The shortest and the longest repeat a count may tell, and the longest stretch without one. */
const LEAST = 3, MOST = 130, PLAIN = 128;

/** Painted masks as text. */
export class TerrainMasks {
  /** @param mask Four bytes a texel. */
  static toText(mask: Uint8Array): string {
    const packed = TerrainMasks.pack(TerrainMasks.byChannel(mask));
    return packed.length < mask.length ? PACKED + TerrainBytes.toBase64(packed) : TerrainBytes.toBase64(mask);
  }

  /** @param text What `toText` made, or plain base64 as terrains were saved before. */
  static fromText(text: string): Uint8Array {
    return text.startsWith(PACKED) ? TerrainMasks.byTexel(TerrainMasks.unpack(TerrainBytes.fromBase64(text.slice(PACKED.length)))) : TerrainBytes.fromBase64(text);
  }

  private static byChannel(mask: Uint8Array): Uint8Array {
    const out = new Uint8Array(mask.length), texels = mask.length / CHANNELS;
    for (let c = 0, o = 0; c < CHANNELS; c++) for (let i = 0; i < texels; i++) out[o++] = mask[i * CHANNELS + c];
    return out;
  }

  private static byTexel(channels: Uint8Array): Uint8Array {
    const out = new Uint8Array(channels.length), texels = channels.length / CHANNELS;
    for (let c = 0, o = 0; c < CHANNELS; c++) for (let i = 0; i < texels; i++) out[i * CHANNELS + c] = channels[o++];
    return out;
  }

  /** A byte under 128: that many bytes and one more follow. From 128 on: the next byte, that many times less 125. */
  private static pack(bytes: Uint8Array): Uint8Array {
    const out: number[] = [], n = bytes.length;
    const repeats = (at: number) => {
      let r = 1;
      while (at + r < n && r < MOST && bytes[at + r] === bytes[at]) r++;
      return r;
    };
    for (let i = 0; i < n;) {
      const r = repeats(i);
      if (r >= LEAST) {
        out.push(r + 125, bytes[i]);
        i += r;
        continue;
      }
      let end = i;
      while (end < n && end - i < PLAIN && !(end + 2 < n && bytes[end] === bytes[end + 1] && bytes[end] === bytes[end + 2])) end++;
      out.push(end - i - 1);
      while (i < end) out.push(bytes[i++]);
    }
    return Uint8Array.from(out);
  }

  private static unpack(packed: Uint8Array): Uint8Array {
    let length = 0;
    for (let i = 0; i < packed.length;) {
      const k = packed[i];
      length += k < PLAIN ? k + 1 : k - 125;
      i += k < PLAIN ? k + 2 : 2;
    }
    const out = new Uint8Array(length);
    for (let i = 0, o = 0; i < packed.length;) {
      const k = packed[i++];
      if (k < PLAIN) {
        out.set(packed.subarray(i, i + k + 1), o);
        i += k + 1;
        o += k + 1;
      } else {
        out.fill(packed[i++], o, o + k - 125);
        o += k - 125;
      }
    }
    return out;
  }
}
