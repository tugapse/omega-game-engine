/**
 * @file sky-noise.ts
 * @description Manages the generation and binding of a 3D noise texture used for simulating
 * atmospheric effects like clouds, stars, and the moon in the sky rendering system.
 */
// The noise the sky's clouds, stars and moon are made of, worked out once into
// a small texture that repeats: reading it costs a fraction of hashing every
// pixel (glsl/sky/noise.glsl).

/** Cells along each side before the noise repeats. A power of two: the shader wraps with a mask. */
const SIZE = 32;

/** The texture unit it is bound to while the sky is drawn. Nothing else binds 3D textures. */
export const SKY_NOISE_UNIT = 1;

/** A WeakMap to store the created WebGLTexture instance per WebGL2RenderingContext. */
const made = new WeakMap<WebGL2RenderingContext, WebGLTexture>();

/** The sky's noise texture, one per context. */
export class SkyNoise {
  /**
   * Generates the raw data for the 3D noise texture.
   * @returns {Uint8Array} An array containing the texel values (r g b a) for the entire 3D texture.
   */
  static texels(): Uint8Array {
    const texels = new Uint8Array(SIZE ** 3 * 4);
    const value = (x: number, y: number, z: number) => SkyNoise.hash(x % SIZE, y % SIZE, z);
    let at = 0;
    for (let z = 0; z < SIZE; z++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++)
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) texels[at++] = Math.floor(value(x + dx, y + dy, z) * 256);
    return texels;
  }

  /**
   * Binds the sky noise texture to the dedicated texture unit (SKY_NOISE_UNIT).
   * If the texture has not been created for the given context, it creates and uploads it.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   */
  static bind(gl: WebGL2RenderingContext): void {
    gl.activeTexture(gl.TEXTURE0 + SKY_NOISE_UNIT);
    gl.bindTexture(gl.TEXTURE_3D, made.get(gl) ?? SkyNoise.create(gl));
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Creates and initializes the 3D noise texture for a given WebGL context.
   * @param {WebGL2RenderingContext} gl The WebGL2 rendering context.
   * @returns {WebGLTexture} The newly created and configured 3D texture.
   */
  private static create(gl: WebGL2RenderingContext): WebGLTexture {
    const texture = gl.createTexture()!;
    made.set(gl, texture);
    gl.bindTexture(gl.TEXTURE_3D, texture);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, SIZE, SIZE, SIZE);
    // Pictures loaded before may have left these on, and they change (or forbid) the upload.
    const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), multiply = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, SIZE, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, SkyNoise.texels());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, multiply);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return texture;
  }

  /**
   * Generates a scrambled integer value between 0 and 1 based on 3D coordinates.
   * @param {number} x The X coordinate.
   * @param {number} y The Y coordinate.
   * @param {number} z The Z coordinate.
   * @returns {number} A normalized pseudo-random value between 0 and 1.
   */
  private static hash(x: number, y: number, z: number): number {
    let h = Math.imul(x + 1, 0x8da6b343) ^ Math.imul(y + 1, 0xd8163841) ^ Math.imul(z + 1, 0xcb1ab31f);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }
}