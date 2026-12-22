// A picture of a whole sky, twice as wide as high: an .hdr, or any image the
// browser reads.
import { Resources } from '../core/resources/resources';
import { HdrImage, HdrPicture } from './hdr-image';

/** The texture unit it is bound to while the sky is drawn. */
export const PANORAMA_UNIT = 4;

/** The widest it is kept: more would not be seen, and takes a lot of memory. */
const WIDEST = 4096;

/**
 * Represents a panorama texture used for rendering the skybox.
 * Manages loading, resizing, and binding of HDR or standard images to a WebGL texture unit.
 */
export class Panorama {
  /** Goes up every time the picture changes. */
  version = 0;
  width = 0;

  private texture: WebGLTexture | null = null;
  private uri = '';

  /**
   * Creates an instance of Panorama.
   * @param gl The WebGL2RenderingContext used for texture operations.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Checks if the panorama texture is ready for rendering.
   * @returns {boolean} True if the texture has been successfully loaded.
   */
  get ready(): boolean {
    return !!this.texture;
  }

  /**
   * Asks for a picture: loads it if it is another one. Empty for none.
   * If the URI is the same as the current one, no action is taken.
   * @param uri The URI of the image resource to load.
   */
  use(uri: string): void {
    if (uri === this.uri) return;
    this.uri = uri;
    if (!uri) return this.show(null, 0);
    this.load(uri).catch((error) => console.error(`The sky's panorama ${uri} could not be loaded.`, error));
  }

  /**
   * Binds the current panorama texture to the designated PANORAMA_UNIT.
   * Leaves unit 0 active.
   */
  bind(): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + PANORAMA_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * Releases all resources associated with the current panorama, including the texture.
   */
  dispose(): void {
    this.uri = '';
    this.show(null, 0);
  }

  /**
   * Loads the image from the given URI, processes it (resizing/decoding), and updates the texture.
   * @param uri The URI of the image resource.
   * @returns {Promise<void>} A promise that resolves when the texture is ready.
   */
  private async load(uri: string): Promise<void> {
    const bytes = new Uint8Array(await Resources.for(this.gl).loadBinary(uri));
    const picture = HdrImage.is(bytes) ? Panorama.fit(HdrImage.read(bytes)) : await Panorama.decode(bytes);
    // Another was asked for in the meantime.
    if (this.uri === uri) this.show(this.send(picture), picture.width);
    if (!('data' in picture)) picture.close();
  }

  /**
   * Updates the internal texture and width state of the panorama.
   * @param texture The new WebGLTexture to display.
   * @param width The width of the loaded picture.
   */
  private show(texture: WebGLTexture | null, width: number): void {
    if (this.texture) this.gl.deleteTexture(this.texture);
    this.texture = texture;
    this.width = width;
    this.version++;
  }

  /**
   * Recursively halves the picture dimensions until the width does not exceed WIDEST.
   * @param picture The HDR picture to fit.
   * @returns {HdrPicture} The scaled-down HDR picture.
   */
  private static fit(picture: HdrPicture): HdrPicture {
    while (picture.width > WIDEST) picture = HdrImage.half(picture);
    return picture;
  }

  /**
   * Decodes raw binary data into an ImageBitmap, potentially resizing it if it exceeds WIDEST.
   * @param bytes The raw binary data of the image.
   * @returns {Promise<ImageBitmap>} A promise resolving to the processed ImageBitmap.
   */
  private static async decode(bytes: Uint8Array): Promise<ImageBitmap> {
    const image = await createImageBitmap(new Blob([bytes as BlobPart]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    if (image.width <= WIDEST) return image;
    const smaller = await createImageBitmap(image, { resizeWidth: WIDEST, resizeHeight: Math.round((image.height * WIDEST) / image.width), resizeQuality: 'high' });
    image.close();
    return smaller;
  }

  /**
   * Converts the picture data (HDR or standard) into a WebGLTexture object and configures its parameters.
   * @param picture The HdrPicture or ImageBitmap to convert.
   * @returns {WebGLTexture} The newly created and configured WebGLTexture.
   */
  private send(picture: HdrPicture | ImageBitmap): WebGLTexture {
    const { gl } = this, texture = gl.createTexture()!, hdr = 'data' in picture;
    // Packed floats get smaller levels only where they can be drawn to.
    const levels = !hdr || !!gl.getExtension('EXT_color_buffer_float');
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const before = [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL].map((name) => [name, gl.getParameter(name)] as const);
    for (const [name] of before) gl.pixelStorei(name, false);
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, picture.width, picture.height, 0, gl.RGB, gl.FLOAT, picture.data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    for (const [name, value] of before) gl.pixelStorei(name, value);
    if (levels) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return texture;
  }
}