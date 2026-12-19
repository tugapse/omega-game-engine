// Pictures of a whole sky made here, to see that each side lands where it should:
// red in front (-Z), green to the right (+X), blue behind, yellow to the left,
// white lines every 45 degrees, and a sun 30 degrees up in front.
const SIDES = [[0.1, 0.1, 0.8], [0.8, 0.7, 0.1], [0.8, 0.1, 0.1], [0.1, 0.7, 0.1]];

function texel(u: number, v: number): number[] {
  const turn = (u * 360 + 45) % 360, up = 90 - v * 180, side = SIDES[Math.floor(turn / 90) % 4];
  if (Math.hypot(u * 360 - 180, up - 30) < 1.5) return [2000, 1800, 1500];
  if (Math.abs(((u * 360 + 22.5) % 45) - 22.5) < 0.4 || Math.abs(((up + 112.5) % 45) - 22.5) < 0.4) return [1, 1, 1];
  return side.map((c) => c * (up > 0 ? 1 : 0.25));
}

/** The URI of one, as an .hdr or as a .png. */
export async function madePanorama(hdr: boolean, width = 2048): Promise<string> {
  const height = width / 2, bytes = new Uint8Array(width * height * 4);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      const color = texel((x + 0.5) / width, (y + 0.5) / height), most = Math.max(...color);
      const e = Math.ceil(Math.log2(most) + 1e-6);
      for (let c = 0; c < 3; c++) bytes[i + c] = hdr ? Math.min(255, (color[c] * 256) / 2 ** e) : 255 * Math.min(1, color[c]) ** (1 / 2.2);
      bytes[i + 3] = hdr ? e + 128 : 255;
    }
  if (hdr) return URL.createObjectURL(new Blob([`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`, bytes]));
  const sheet = new OffscreenCanvas(width, height);
  sheet.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0);
  return URL.createObjectURL(await sheet.convertToBlob({ type: 'image/png' }));
}
