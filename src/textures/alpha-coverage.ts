/**
 * Mipmaps for textures cut out by their alpha. The averages a smaller mipmap
 * holds put thin leaves and needles under the cutoff, and they vanish with
 * distance; and clear texels, black in most PNG files, darken what is left.
 * Here a clear texel takes the colour of those round it, and each mipmap's
 * alpha is raised until as much of it is drawn as of the full picture.
 */

/** A mipmap's pixels, four bytes each. */
export interface MipLevel { rgba: Uint8Array; width: number; height: number }

/** Steps in the search for a mipmap's scale: finer than a byte of alpha. */
const STEPS = 12;
/** A mipmap's alpha is raised this many times at most. */
const MAX_SCALE = 8;

export class AlphaCoverage {
  /**
   * How much of a picture is drawn.
   * @param rgba The pixels, four bytes each.
   * @param cutoff Alpha (0 to 1) below which they are not.
   * @param scale What their alpha is multiplied by first.
   * @returns 0 to 1.
   */
  static of(rgba: ArrayLike<number>, cutoff: number, scale = 1): number {
    const least = (cutoff * 255) / scale;
    let drawn = 0;
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i] >= least) drawn++;
    return rgba.length ? drawn / (rgba.length / 4) : 0;
  }

  /**
   * Raises the alpha of a mipmap, in place, until as much of it is drawn as wanted; never lowers it.
   * @param rgba The mipmap's pixels.
   * @param cutoff Alpha (0 to 1) below which they are not drawn.
   * @param wanted The part to draw, 0 to 1.
   * @returns What the alpha was multiplied by.
   */
  static keep(rgba: Uint8Array, cutoff: number, wanted: number): number {
    if (AlphaCoverage.of(rgba, cutoff) >= wanted) return 1;
    let low = 1, high = MAX_SCALE;
    for (let i = 0; i < STEPS; i++) {
      const middle = (low + high) / 2;
      if (AlphaCoverage.of(rgba, cutoff, middle) < wanted) low = middle;
      else high = middle;
    }
    for (let i = 3; i < rgba.length; i += 4) rgba[i] = Math.min(255, Math.round(rgba[i] * high));
    return high;
  }

  /**
   * All the mipmaps of a picture.
   * @param rgba Its pixels; clear ones get a colour, in place.
   * @param width Its width.
   * @param height Its height.
   * @param cutoff Alpha (0 to 1) below which texels are not drawn.
   * @returns The levels, the picture first and one texel last.
   */
  static levels(rgba: Uint8Array, width: number, height: number, cutoff: number): MipLevel[] {
    const levels: MipLevel[] = [{ rgba, width, height }];
    for (let last = levels[0]; last.width > 1 || last.height > 1; last = levels[levels.length - 1]) levels.push(AlphaCoverage.half(last));
    for (let i = levels.length - 2; i >= 0; i--) AlphaCoverage.fill(levels[i], levels[i + 1]);
    const wanted = AlphaCoverage.of(rgba, cutoff);
    for (const level of levels.slice(1)) AlphaCoverage.keep(level.rgba, cutoff, wanted);
    return levels;
  }

  /**
   * Gives a texture mipmaps that keep what is drawn and its colour. Reads it
   * back from the GPU, so it is for when a texture is loaded.
   * @param gl The context.
   * @param texture An RGBA8 texture.
   * @param width Its width.
   * @param height Its height.
   * @param cutoff Alpha (0 to 1) below which texels are not drawn.
   */
  static mipmaps(gl: WebGL2RenderingContext, texture: WebGLTexture, width: number, height: number, cutoff: number): void {
    const target = gl.createFramebuffer(), before = gl.getParameter(gl.FRAMEBUFFER_BINDING), bound = gl.getParameter(gl.TEXTURE_BINDING_2D);
    const flipped = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), multiplied = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const readable = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, rgba = new Uint8Array(width * height * 4);
    if (readable) gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.bindFramebuffer(gl.FRAMEBUFFER, before);
    gl.deleteFramebuffer(target);
    if (!readable) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    AlphaCoverage.levels(rgba, width, height, cutoff).forEach((l, i) => gl.texSubImage2D(gl.TEXTURE_2D, i, 0, 0, l.width, l.height, gl.RGBA, gl.UNSIGNED_BYTE, l.rgba));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipped);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, multiplied);
    gl.bindTexture(gl.TEXTURE_2D, bound);
  }

  /** Half as wide and high: colours count by their alpha. */
  private static half({ rgba, width, height }: MipLevel): MipLevel {
    const w = Math.max(1, width >> 1), h = Math.max(1, height >> 1), out = new Uint8Array(w * h * 4);
    const right = width > 1 ? 4 : 0, down = height > 1 ? width * 4 : 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = ((height > 1 ? y * 2 : 0) * width + (width > 1 ? x * 2 : 0)) * 4, b = a + right, c = a + down, d = c + right, o = (y * w + x) * 4;
        const wa = rgba[a + 3], wb = rgba[b + 3], wc = rgba[c + 3], wd = rgba[d + 3], sum = wa + wb + wc + wd;
        if (!sum) continue;
        for (let k = 0; k < 3; k++) out[o + k] = (rgba[a + k] * wa + rgba[b + k] * wb + rgba[c + k] * wc + rgba[d + k] * wd) / sum + 0.5;
        // Never down to none: what is next to nothing still has its colour.
        out[o + 3] = Math.max(1, Math.round(sum / 4));
      }
    }
    return { rgba: out, width: w, height: h };
  }

  /** Clear texels take the colour of the next mipmap, which has that of those round them. */
  private static fill({ rgba, width, height }: MipLevel, next: MipLevel): void {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (rgba[i + 3]) continue;
        const j = (Math.min(y >> 1, next.height - 1) * next.width + Math.min(x >> 1, next.width - 1)) * 4;
        for (let k = 0; k < 3; k++) rgba[i + k] = next.rgba[j + k];
      }
    }
  }
}
