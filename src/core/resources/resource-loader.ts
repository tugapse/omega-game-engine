/** An image the GPU can upload: what `texImage2D` accepts, with its size. */
export type LoadedImage = (HTMLImageElement | ImageBitmap) & { width: number; height: number };

/**
 * How the engine fetches resource files. The host can replace it, e.g. to
 * add an Authorization header or to map `asset://<id>` to its own API.
 */
export interface ResourceLoader {
  /**
   * Text files: shaders, OBJ meshes. Rejects on a failed request.
   * @param uri The URI of the text resource to load.
   * @returns A promise that resolves with the content of the file as a string.
   */
  loadText(uri: string): Promise<string>;
  /**
   * Images for textures. Rejects when the image cannot be loaded.
   * @param uri The URI of the image resource to load.
   * @returns A promise that resolves with the loaded image object, including dimensions.
   */
  loadImage(uri: string): Promise<LoadedImage>;
  /**
   * Binary files: 3D models (FBX). Optional for older loaders.
   * @param uri The URI of the binary resource to load.
   * @returns A promise that resolves with the file content as an ArrayBuffer.
   */
  loadBinary?(uri: string): Promise<ArrayBuffer>;
}

/**
 * Turns a stored URI into a URL to load (see `Resources.setUriResolver`).
 * Kept for hosts that only need to rewrite URLs; a custom ResourceLoader
 * replaces it entirely.
 * @callback UriResolver
 * @param uri The original resource URI.
 * @returns A string representing the final URL, or a Promise resolving to that URL.
 */
export type UriResolver = (uri: string) => string | Promise<string>;

/**
 * The default loader: `fetch` for text and an `<img>` for images, both
 * through an optional URI resolver. Behaves like the engine always did.
 * @class
 */
export class DefaultResourceLoader implements ResourceLoader {
  /**
   * @param resolve A function that resolves the resource URI to a loadable URL.
   */
  constructor(private readonly resolve: (uri: string) => Promise<string>) {}

  /**
   * Loads text content from a specified URI using the configured resolver.
   * @param uri The URI of the text resource.
   * @returns A promise that resolves with the text content.
   * @throws {Error} If the HTTP response status is not OK.
   */
  async loadText(uri: string): Promise<string> {
    const response = await fetch(await this.resolve(uri));
    if (!response.ok) {
      throw new Error(`Failed to load ${uri} (HTTP ${response.status})`);
    }
    return response.text();
  }

  /**
   * Loads binary content from a specified URI using the configured resolver.
   * @param uri The URI of the binary resource.
   * @returns A promise that resolves with the content as an ArrayBuffer.
   * @throws {Error} If the HTTP response status is not OK.
   */
  async loadBinary(uri: string): Promise<ArrayBuffer> {
    const response = await fetch(await this.resolve(uri));
    if (!response.ok) {
      throw new Error(`Failed to load ${uri} (HTTP ${response.status})`);
    }
    return response.arrayBuffer();
  }

  /**
   * Loads an image resource from a specified URI using the configured resolver.
   * @param uri The URI of the image resource.
   * @returns A promise that resolves with the loaded image object, including dimensions.
   * @throws {Error} If the image fails to load.
   */
  async loadImage(uri: string): Promise<LoadedImage> {
    const url = await this.resolve(uri);
    return new Promise<LoadedImage>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Failed to load image: ${uri}`));
      image.src = url;
    });
  }
}