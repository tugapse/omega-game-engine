/**
 * @fileoverview Implements a TextureArray class for managing WebGL2 TEXTURE_2D_ARRAY resources.
 * This class allows for storing multiple layers of texture data (e.g., terrain layers)
 * within a single GPU texture object, accessible via layer indexing in shaders.
 */
// A 2D texture array (WebGL2 TEXTURE_2D_ARRAY): layers of the same size in
// one texture, picked by index in the shader. The terrain keeps its layers'
// colours and normals in two of these, so a draw binds two textures however
// many layers there are. Filled from RGBA bytes, repeating, with mipmaps.

/**
 * Represents a WebGL2 Texture Array, allowing multiple layers of texture data
 * to be bound and accessed simultaneously.
 */
export class TextureArray {
  /** The underlying WebGLTexture object. */
  public glTexture: WebGLTexture | null = null;

  /**
   * Creates an instance of TextureArray.
   * @param gl The WebGL2RenderingContext used for texture operations.
   * @param size The width and height of each layer (must be a power of two for mipmapping).
   * @param layers The number of layers (slices) in the texture array.
   */
  constructor(private gl: WebGL2RenderingContext, readonly size: number, readonly layers: number) {
    const tex = gl.createTexture();
    this.glTexture = tex;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    const levels = Math.floor(Math.log2(size)) + 1;
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, size, size, Math.max(1, layers));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) {
      const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
      gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
  }

  /**
   * Writes data to a specific layer of the texture array.
   * @param layer The index of the layer to update (0 to layers - 1).
   * @param rgba The RGBA data buffer (Uint8Array or Uint8ClampedArray) for the layer.
   */
  setLayer(layer: number, rgba: Uint8Array | Uint8ClampedArray): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.glTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, this.size, this.size, 1, gl.RGBA, gl.UNSIGNED_BYTE,
      rgba instanceof Uint8ClampedArray ? new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength) : rgba);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
  }

  /**
   * Generates mipmaps for the entire texture array after all layers have been set.
   */
  generateMipmaps(): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.glTexture);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
  }

  /**
   * Binds the texture array to a specific texture unit for use in shaders.
   * @param unit The texture unit index (e.g., 0, 1, 2...).
   */
  bind(unit: number): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D_ARRAY, this.glTexture);
  }

  /**
   * Releases the underlying WebGLTexture resource to prevent memory leaks.
   */
  destroy(): void {
    if (this.glTexture) this.gl.deleteTexture(this.glTexture);
    this.glTexture = null;
  }
}