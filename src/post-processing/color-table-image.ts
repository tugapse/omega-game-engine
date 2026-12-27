/** A colour table read from its image: `size` values of each of red, green and blue. */
export interface ColorTableData {
  size: number;
  /** RGBA, red first, then green, then blue. */
  data: Uint8Array;
}

/** Reads the images colour tables come in. */
export class ColorTableImage {
  /** How many values of each colour an image of this size has; 0 when it is not a table. */
  static sizeOf(width: number, height: number): number {
    const size = Math.round(Math.cbrt(width * height));
    return size >= 2 && size ** 3 === width * height && width % size === 0 && height % size === 0 ? size : 0;
  }

  /**
   * The table in an image: squares of red by green, one for each blue, in a row
   * (1024 x 32, 256 x 16) or in several (512 x 512). Some have more green
   * further up (Unity) and others further down (Unreal): the image itself tells.
   * @param pixels RGBA, from the top.
   * @returns Null when its size is not one of a table.
   */
  static read(pixels: ArrayLike<number>, width: number, height: number): ColorTableData | null {
    const size = ColorTableImage.sizeOf(width, height);
    if (!size) return null;
    const perRow = width / size, data = new Uint8Array(size ** 3 * 4);
    const at = (r: number, y: number, b: number) => ((Math.floor(b / perRow) * size + y) * width + (b % perRow) * size + r) * 4;
    let top = 0, bottom = 0;
    for (let b = 0; b < size; b++)
      for (let r = 0; r < size; r++) {
        top += pixels[at(r, 0, b) + 1];
        bottom += pixels[at(r, size - 1, b) + 1];
      }
    const upwards = top > bottom;
    let to = 0;
    for (let b = 0; b < size; b++)
      for (let g = 0; g < size; g++)
        for (let r = 0; r < size; r++) {
          const from = at(r, upwards ? size - 1 - g : g, b);
          for (let i = 0; i < 4; i++) data[to++] = pixels[from + i];
        }
    return { size, data };
  }
}
