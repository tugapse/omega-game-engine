// The pictures of an Atmosphere on the GPU.
import { AIR_HEIGHT, AIR_WIDTH, Atmosphere } from './atmosphere';

/** The texture unit they are bound to while the sky is drawn. Other things use it for 2D textures, not for arrays. */
export const ATMOSPHERE_UNIT = 2;

/** The side of its layers: the atmosphere's two pictures take a corner of theirs, and the third (CloudShadowMap) needs all of it. */
export const PICTURES_SIZE = 256;

/**
 * One sky's pictures, in the layers of an array.
 * Manages the WebGLTexture resource for atmosphere data.
 */
export class AtmosphereTexture {
  private texture: WebGLTexture | null = null;
  private version = -1;

  /**
   * Creates an instance of AtmosphereTexture.
   * @param gl The WebGL2RenderingContext used for texture operations.
   */
  constructor(private readonly gl: WebGL2RenderingContext) {}

  /**
   * Binds the atmosphere texture to a specified unit, updating the texture if the source atmosphere has changed.
   * Leaves unit 0 active.
   * @param from The Atmosphere object containing the texture data.
   * @param unit The texture unit to bind to (defaults to ATMOSPHERE_UNIT).
   */
  bind(from: Atmosphere, unit: number = ATMOSPHERE_UNIT): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, (this.texture ??= this.create()));
    if (this.version !== from.version) this.send(from);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * The texture, once bound.
   * @returns The WebGLTexture object, or null if not initialized.
   */
  get layers(): WebGLTexture | null {
    return this.texture;
  }

  /**
   * Releases the underlying WebGLTexture resource.
   */
  dispose(): void {
    if (this.texture) this.gl.deleteTexture(this.texture);
    this.texture = null;
    this.version = -1;
  }

  /**
   * Creates and configures the WebGLTexture for 3D array storage.
   * @returns The newly created WebGLTexture.
   */
  private create(): WebGLTexture {
    const { gl } = this, texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA16F, PICTURES_SIZE, PICTURES_SIZE, 3);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, name, gl.LINEAR);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, name, gl.CLAMP_TO_EDGE);
    return texture;
  }

  /**
   * Uploads the texture data from the Atmosphere object to the GPU texture.
   * @param from The Atmosphere object whose data is being uploaded.
   */
  private send(from: Atmosphere): void {
    const { gl } = this;
    // Pictures loaded before may have left these on, and 3D uploads do not take them.
    const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), multiply = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, AIR_WIDTH, AIR_HEIGHT, 2, gl.RGBA, gl.FLOAT, from.texels);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, multiply);
    this.version = from.version;
  }
}