import { RenderTarget } from '../core/render/render-target';
import { Texture } from './texture';

/** URI scheme of the textures cameras render into: `rendertexture://<name>`. */
export const RENDER_TEXTURE_SCHEME = 'rendertexture://';

/**
 * Checks if the provided URI string starts with the render texture scheme.
 * @param {string | undefined | null} uri The URI to check.
 * @returns {boolean} True if the URI is a render texture URI, false otherwise.
 */
export function isRenderTextureUri(uri: string | undefined | null): boolean {
  return !!uri && uri.startsWith(RENDER_TEXTURE_SCHEME);
}

/**
 * Constructs a full render texture URI from a given name.
 * If the name is already a valid render texture URI, it is returned unchanged.
 * @param {string} name The base name for the render texture.
 * @returns {string} The complete render texture URI.
 */
export function renderTextureUri(name: string): string {
  return isRenderTextureUri(name) ? name : RENDER_TEXTURE_SCHEME + name;
}

/**
 * A texture a camera renders into (see `Camera.targetTexture`). Materials use
 * it like any other texture, by its URI `rendertexture://<name>`.
 *
 * It keeps two colour targets and swaps them after each render: what the
 * camera draws goes into one while materials read the other. Otherwise an
 * object showing the texture inside that camera's own view would read the
 * texture being drawn into (a feedback loop WebGL refuses).
 * @extends Texture
 */
export class RenderTexture extends Texture {
  private readonly targets: (RenderTarget | null)[] = [null, null];
  private readIndex = 0;
  private written = false;

  /**
   * Creates an instance of RenderTexture.
   * @param {WebGL2RenderingContext} gl The WebGL 2 rendering context.
   * @param {string} uri The base name for the render texture.
   */
  constructor(gl: WebGL2RenderingContext, uri: string) {
    super(gl, renderTextureUri(uri));
    this.isLoaded = true;
    this.name = this.textureName;
  }

  /**
   * The name after `rendertexture://`.
   * @returns {string} The name component of the texture URI.
   */
  get textureName(): string {
    return this.textureUri!.slice(RENDER_TEXTURE_SCHEME.length);
  }

  /**
   * The colour texture materials read: the last finished render, or null
   * before the first one.
   * @returns {WebGLTexture | null} The texture ready for reading, or null if no render has finished.
   */
  override get glTexture(): WebGLTexture | null {
    return this.written ? this.targets[this.readIndex]?.colorTexture ?? null : null;
  }

  /**
   * Gets the target to render into now, at this size. Call `endWrite()` after.
   * @param {number} width The desired width of the render target.
   * @param {number} height The desired height of the render target.
   * @returns {RenderTarget} The RenderTarget ready for drawing.
   */
  beginWrite(width: number, height: number): RenderTarget {
    const i = 1 - this.readIndex;
    let target = this.targets[i];
    if (!target) target = this.targets[i] = new RenderTarget(this.gl!, width, height, { color: 'rgba8', depth: null });
    target.resize(width, height);
    this._width = target.width;
    this._height = target.height;
    return target;
  }

  /**
   * Marks the current render as finished, making it available for reading in the next frame.
   */
  endWrite(): void {
    this.readIndex = 1 - this.readIndex;
    this.written = true;
  }

  /**
   * Nothing to load: the pixels come from the camera.
   * @returns {Promise<void>} A resolved promise indicating no loading is required.
   */
  override load(): Promise<void> {
    return Promise.resolve();
  }

  /**
   * The targets use LINEAR filtering and no mipmaps.
   * @override
   */
  override setTextureParameters(): void {}

  /**
   * Binds the texture's current read target to the rendering context.
   * @override
   */
  override bind(): void {
    this.gl?.bindTexture(this.gl.TEXTURE_2D, this.glTexture);
    this._isBound = true;
  }

  /**
   * Disposes of all associated render targets and resets the state.
   * @override
   */
  override destroy(): void {
    for (const t of this.targets) t?.dispose();
    this.targets[0] = this.targets[1] = null;
    this.written = false;
  }
}