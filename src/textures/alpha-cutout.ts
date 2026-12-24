import type { Texture } from './texture';

/** The cutoff a texture that needs one is given. */
export const DEFAULT_ALPHA_CUTOFF = 0.5;

/** Pictures are measured this wide and high at most. */
const SAMPLE_SIZE = 256;
/** Alpha (0 to 255) under which a texel is clear, and over which it is solid. */
const CLEAR = 26;
const SOLID = 230;
/** At least this share of the picture is clear: less is noise. */
const MIN_CLEAR = 0.001;

/**
 * Tells whether a colour texture is one with holes (torn cloth, leaves, hair),
 * which has to be cut out by its alpha, and not a solid or a see-through one.
 */
export class AlphaCutout {
  /**
   * Whether RGBA pixels have clear parts among solid ones. A picture mostly
   * half-clear is glass or smoke, which has to be blended.
   * @param rgba The pixels, four bytes each.
   */
  static hasHoles(rgba: ArrayLike<number>): boolean {
    const total = rgba.length / 4;
    let clear = 0, solid = 0;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] < CLEAR) clear++;
      else if (rgba[i] > SOLID) solid++;
    }
    return clear >= total * MIN_CLEAR && solid > total - clear - solid;
  }

  /**
   * The `alphaCutoff` for a material that draws a texture: 0 when it has no
   * holes, or when its picture cannot be read.
   * @param texture The colour texture; it is loaded first.
   */
  static async cutoffFor(texture: Texture): Promise<number> {
    try {
      await texture.load();
      const pixels = AlphaCutout.pixels(texture.picture);
      return pixels && AlphaCutout.hasHoles(pixels) ? DEFAULT_ALPHA_CUTOFF : 0;
    } catch {
      return 0;
    }
  }

  private static pixels(image: Texture['picture']): Uint8ClampedArray | null {
    if (!image?.width || !image.height || typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(image.width, SAMPLE_SIZE);
    canvas.height = Math.min(image.height, SAMPLE_SIZE);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image as CanvasImageSource, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
  }
}
