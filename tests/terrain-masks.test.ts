/** The painted masks as text: smaller, the same when they come back, and the old ones still read. */
import { describe, expect, it } from 'vitest';
import { TerrainBytes } from '../src/terrain/terrain-bytes';
import { TerrainMasks } from '../src/terrain/terrain-masks';

const mask = (texels: number, of: (i: number) => number) => Uint8Array.from({ length: texels * 4 }, (_, i) => of(i));
const back = (m: Uint8Array) => Buffer.from(TerrainMasks.fromText(TerrainMasks.toText(m))).equals(Buffer.from(m));

describe('TerrainMasks', () => {
  it('writes a mask painted all over in a few characters', () => {
    const m = mask(128 * 128, (i) => [141, 192, 134, 172][i % 4]);
    expect(TerrainMasks.toText(m).length).toBeLessThan(m.length / 40);
    expect(back(m)).toBe(true);
  });

  it('gives back every mask as it was', () => {
    let s = 7;
    const random = () => (s = (s * 1103515245 + 12345) >>> 0) >>> 24;
    // Noise, none, runs of every length around the limits, pairs, and a painted patch.
    for (const m of [mask(500, random), mask(0, random), mask(300, () => 0), mask(700, (i) => (i >> 2) % 2 ? 9 : 4), mask(800, (i) => (i >> 3) & 255), mask(4096, (i) => ((i >> 2) % 64 < 20 ? 255 - ((i >> 2) % 5) : 0))]) expect(back(m)).toBe(true);
    for (const run of [2, 3, 4, 127, 128, 129, 130, 131, 132, 260]) expect(back(mask(520, (i) => Math.floor((i >> 2) / run) & 255)), `${run}`).toBe(true);
  });

  it('leaves noise plain, and reads what was saved plain', () => {
    const m = mask(16, (i) => (i * 97) & 255);
    expect(TerrainMasks.toText(m)).toBe(TerrainBytes.toBase64(m));
    expect([...TerrainMasks.fromText(TerrainBytes.toBase64(m))]).toEqual([...m]);
  });
});
