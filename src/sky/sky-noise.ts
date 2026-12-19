// The noise the sky's clouds, stars and moon are made of, worked out once into
// a small texture that repeats: reading it costs a fraction of hashing every
// pixel (glsl/sky/noise.glsl).

/** Cells along each side before the noise repeats. A power of two: the shader wraps with a mask. */
const SIZE = 32;

/** The texture unit it is bound to while the sky is drawn. Nothing else binds 3D textures. */
export const SKY_NOISE_UNIT = 1;

const made = new WeakMap<WebGL2RenderingContext, WebGLTexture>();

/** The sky's noise texture, one per context. */
export class SkyNoise {
  /** Texels (r g b a): the values at the cell's corners (0, 0), (1, 0), (0, 1) and (1, 1) in x and y. */
  static texels(): Uint8Array {
    const texels = new Uint8Array(SIZE ** 3 * 4);
    const value = (x: number, y: number, z: number) => SkyNoise.hash(x % SIZE, y % SIZE, z);
    let at = 0;
    for (let z = 0; z < SIZE; z++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++)
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) texels[at++] = Math.floor(value(x + dx, y + dy, z) * 256);
    return texels;
  }

  /** Binds it to SKY_NOISE_UNIT, making it the first time. Leaves unit 0 active. */
  static bind(gl: WebGL2RenderingContext): void {
    gl.activeTexture(gl.TEXTURE0 + SKY_NOISE_UNIT);
    gl.bindTexture(gl.TEXTURE_3D, made.get(gl) ?? SkyNoise.create(gl));
    gl.activeTexture(gl.TEXTURE0);
  }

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

  /** From 0 to 1 (not 1), the same for the same cell: scrambled integers. */
  private static hash(x: number, y: number, z: number): number {
    let h = Math.imul(x + 1, 0x8da6b343) ^ Math.imul(y + 1, 0xd8163841) ^ Math.imul(z + 1, 0xcb1ab31f);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }
}
