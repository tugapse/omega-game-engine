// The colour tables in use, as 3D textures: loaded the first time a look asks
// for each, and left out of the picture until then.
import type { LoadedImage } from '../core/resources/resource-loader';
import { Resources } from '../core/resources/resources';
import { ColorTableImage } from './color-table-image';

/** Loads and keeps the tables of one GL context. */
export class ColorTables {
  /** By address; null while it loads, or when it is not a table. */
  private readonly textures = new Map<string, WebGLTexture | null>();

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** The table of an image, or null when it is not there yet. */
  get(uri: string): WebGLTexture | null {
    const texture = this.textures.get(uri);
    if (texture === undefined) void this.load(uri);
    return texture ?? null;
  }

  dispose(): void {
    for (const texture of this.textures.values()) if (texture) this.gl.deleteTexture(texture);
    this.textures.clear();
  }

  private async load(uri: string): Promise<void> {
    this.textures.set(uri, null);
    try {
      const texture = this.upload(await Resources.for(this.gl).loadImage(uri));
      // Disposed while it was loading: nobody would free it.
      if (this.textures.has(uri)) this.textures.set(uri, texture);
      else this.gl.deleteTexture(texture);
    } catch (error) {
      console.warn(`Colour table ${uri} is left out:`, error);
    }
  }

  private upload(image: LoadedImage): WebGLTexture {
    const { gl } = this, { width, height } = image;
    if (!ColorTableImage.sizeOf(width, height)) throw new Error(`an image of ${width} x ${height} is not a table. Use a strip, such as 1024 x 32 or 256 x 16.`);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(image, 0, 0);
    const { size, data } = ColorTableImage.read(context.getImageData(0, 0, width, height).data, width, height)!;

    const texture = gl.createTexture()!;
    const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL) as boolean, premultiply = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL) as boolean;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_3D, texture);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, size, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, wrap, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_3D, null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    return texture;
  }
}
