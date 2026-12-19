/** Reading .hdr pictures. */
import { describe, expect, it } from 'vitest';
import { HdrImage } from '../src/sky/hdr-image';

const file = (header: string, pixels: number[]) => new Uint8Array([...new TextEncoder().encode(header), ...pixels]);
const HEAD = '#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n';

describe('a Radiance picture', () => {
  it('reads rows as they are', () => {
    const { width, height, data } = HdrImage.read(file(`${HEAD}-Y 1 +X 2\n`, [128, 64, 0, 129, 128, 128, 128, 136]));
    expect([width, height]).toEqual([2, 1]);
    expect([...data]).toEqual([1, 0.5, 0, 128, 128, 128]);
  });

  it('reads packed rows, with repeats and without', () => {
    const channel = (value: number) => [128 + 5, value, 3, value, value, value];
    const row = [2, 2, 0, 8, ...channel(128), ...channel(64), ...channel(0), ...channel(129)];
    const { data } = HdrImage.read(file(`${HEAD}-Y 2 +X 8\n`, [...row, ...row]));
    expect(data.length).toBe(48);
    for (let i = 0; i < 48; i += 3) expect([...data.subarray(i, i + 3)]).toEqual([1, 0.5, 0]);
  });

  it('refuses what is not one, is cut short or is too big', () => {
    expect(() => HdrImage.read(new Uint8Array([137, 80, 78, 71]))).toThrow(/Not a Radiance/);
    expect(() => HdrImage.read(file(`${HEAD}-Y 2 +X 2\n`, [1, 2, 3, 4]))).toThrow(/cut short/);
    expect(() => HdrImage.read(file(`${HEAD}-Y 1 +X 8\n`, [2, 2, 0, 8, 200, 1]))).toThrow(/cut short/);
    expect(() => HdrImage.read(file(`${HEAD}-Y 99999 +X 99999\n`, []))).toThrow(/size/);
    expect(() => HdrImage.read(file('#?RADIANCE\nFORMAT=32-bit_rle_xyze\n\n-Y 1 +X 1\n', [0, 0, 0, 0]))).toThrow(/format/);
  });

  it('halves to the mean of four', () => {
    const data = new Float32Array([1, 0, 0, 3, 0, 0, 5, 0, 0, 7, 0, 0]);
    expect([...HdrImage.half({ width: 2, height: 2, data }).data]).toEqual([4, 0, 0]);
  });
});
