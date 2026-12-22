/**
 * @fileoverview Provides shared, one-texel fallback textures for rendering contexts.
 * These textures are generated on demand and shared across all rendering operations
 * within a specific WebGL context when a material lacks a defined texture map.
 */
// One-texel textures bound where a material has no map, or one still loading:
// made at once and shared by everyone drawing with the context.

/** What a missing map stands for. */
export type FallbackTexture = 'white' | 'black' | 'normal';

const TEXELS: Record<FallbackTexture, [number, number, number, number]> = {
  white: [255, 255, 255, 255],
  black: [0, 0, 0, 255],
  normal: [128, 128, 255, 255], // a flat surface
};

const made = new WeakMap<WebGL2RenderingContext, Partial<Record<FallbackTexture, WebGLTexture>>>();

/** The shared one-texel textures of a context. */
export class FallbackTextures {
  /**
   * A one-texel texture, made the first time it is asked for. Making it leaves
   * it bound to the active texture unit.
   * @param gl The context.
   * @param kind Which texel.
   * @returns The WebGLTexture object for the requested fallback kind.
   */
  static get(gl: WebGL2RenderingContext, kind: FallbackTexture): WebGLTexture {
    let textures = made.get(gl);
    if (!textures) made.set(gl, (textures = {}));
    let texture = textures[kind];
    if (!texture) {
      texture = textures[kind] = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(TEXELS[kind]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    return texture;
  }
}