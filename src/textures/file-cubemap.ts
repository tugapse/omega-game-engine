import type { LoadedImage } from '../core/resources/resource-loader';
import { CUBEMAP_SIDES, CubemapFile, CubemapSideInfo } from './cubemap-file';
import { CubemapTexture } from './cubemap-texture';

/** The widest a side is kept. */
const WIDEST = 2048;

/** How the texture reads its files. */
export interface CubemapFileReader {
  loadText(uri: string): Promise<string>;
  loadImage(uri: string): Promise<LoadedImage>;
}

/**
 * The cubemap of a `.cubemap` file. Shaders read it by a direction of the
 * world as it is: the images are turned as they are sent, so that each shows
 * the right way round from inside the cube.
 * @augments {CubemapTexture}
 */
export class FileCubemap extends CubemapTexture {
  protected override _className = 'FileCubemap';
  private asked = 0;

  constructor(gl: WebGL2RenderingContext, readonly fileUri: string, private readonly files: CubemapFileReader) {
    super(gl);
  }

  /** The side of a face in texels. */
  get size(): number {
    return this._width;
  }

  /** Reads the file and its images; the texture before stays until they are ready. */
  override async load(): Promise<void> {
    const gl = this.gl!, turn = ++this.asked;
    const images = CubemapFile.read(await this.files.loadText(this.fileUri));
    const loaded = await Promise.all(CUBEMAP_SIDES.map(async (side) => {
      const uri = images[side.id];
      return uri ? this.files.loadImage(uri).catch((error) => {
        console.error(`[FileCubemap] ${this.fileUri}: the ${side.id} image could not be loaded.`, error);
        return null;
      }) : null;
    }));
    if (turn !== this.asked) return;
    const size = FileCubemap.sizeFor(loaded);
    const texture = FileCubemap.send(gl, size, CUBEMAP_SIDES.map((side, i) => FileCubemap.turned(loaded[i] ?? null, side, size)));
    if (this._glTexture) gl.deleteTexture(this._glTexture);
    this._glTexture = texture;
    this._width = this._height = size;
    this.isLoaded = true;
  }

  /** The largest side of the images, within reason: every face has the same. */
  static sizeFor(images: readonly (Pick<LoadedImage, 'width' | 'height'> | null)[]): number {
    return Math.min(WIDEST, Math.max(1, ...images.map((i) => (i ? Math.max(i.width, i.height) : 1))));
  }

  /**
   * A side's image as WebGL lays faces out, which is as seen from outside:
   * mirrored across, or up and down for the top and the bottom.
   */
  private static turned(image: LoadedImage | null, side: CubemapSideInfo, size: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    if (!image) {
      ctx.fillRect(0, 0, size, size);
      return canvas;
    }
    if (side.forward[1]) ctx.setTransform(1, 0, 0, -1, 0, size);
    else ctx.setTransform(-1, 0, 0, 1, size, 0);
    ctx.drawImage(image, 0, 0, size, size);
    return canvas;
  }

  private static send(gl: WebGL2RenderingContext, size: number, faces: readonly HTMLCanvasElement[]): WebGLTexture {
    const texture = gl.createTexture()!;
    const before = [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL].map((name) => [name, gl.getParameter(name)] as const);
    for (const [name] of before) gl.pixelStorei(name, false);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.floor(Math.log2(size)) + 1, gl.RGBA8, size, size);
    faces.forEach((face, i) => {
      gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + CUBEMAP_SIDES[i]!.face, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, face);
    });
    for (const [name, value] of before) gl.pixelStorei(name, value);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, axis, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
    return texture;
  }
}
