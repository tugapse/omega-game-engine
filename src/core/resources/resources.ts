import { ResourceManager, ResourceManagerStats } from './resource-manager';
import { DefaultResourceLoader, ResourceLoader, UriResolver } from './resource-loader';
import { Texture } from '../../textures/texture';
import { CubemapVersions } from '../../textures/cubemap-versions';
import { PropVersions } from '../../props/prop-versions';
import { BuiltinTextureUrls } from './builtin-textures';

/**
 * Entry point to the engine's resources.
 *
 * Each WebGL context has its own {@link ResourceManager} (GL objects belong
 * to the context that made them). `Resources.for(gl)` returns it, creating
 * it on first use; without `gl`, the context used most recently.
 *
 * ```ts
 * const resources = Resources.for(gl);
 * const handle = await resources.textures.acquire('asset://42'); // held
 * handle.release();                                              // let go
 * const white = await resources.getTexture(BuiltinTextures.white); // shared, not held
 * ```
 */
export abstract class Resources {
  private static managers = new Map<WebGL2RenderingContext | null, ResourceManager>();
  private static currentGl: WebGL2RenderingContext | null = null;
  private static uriResolver: UriResolver | null = null;
  private static customLoader: ResourceLoader | null = null;

  /** The engine's own loader: fetch and <img>, through the URI resolver. */
  static readonly defaultLoader: ResourceLoader = new DefaultResourceLoader((uri) =>
    Resources.resolveUri(uri),
  );

  /**
   * The resource manager of a WebGL context (or of the one used most recently).
   * @param gl Optional WebGL2RenderingContext. If provided, the manager is created for this context. If null or undefined, the most recently used context is used.
   * @returns The ResourceManager instance associated with the context.
   */
  static for(gl?: WebGL2RenderingContext | null): ResourceManager {
    const key = gl ?? Resources.currentGl;
    if (gl) Resources.currentGl = gl;
    let manager = Resources.managers.get(key);
    if (!manager) {
      manager = new ResourceManager(key, Resources.loader);
      Resources.managers.set(key, manager);
    }
    return manager;
  }

  /**
   * Replaces how every manager loads files (`null` restores the default),
   * e.g. to fetch with an Authorization header.
   * @param loader The new ResourceLoader to use for all managers, or null to revert to default.
   */
  static setLoader(loader: ResourceLoader | null): void {
    Resources.customLoader = loader;
    for (const manager of Resources.managers.values()) manager.setLoader(Resources.loader);
  }

  /**
   * Rewrites URIs before the default loader fetches them (`null` clears it).
   * @param resolver The UriResolver to use for rewriting URIs, or null to disable custom resolution.
   */
  static setUriResolver(resolver: UriResolver | null): void {
    Resources.uriResolver = resolver;
  }

  /**
   * The URL to load for a URI: a built-in data URL, the resolver's result, or the URI.
   * @param uri The original URI string.
   * @returns A promise that resolves to the final URL string to be loaded.
   */
  static async resolveUri(uri: string): Promise<string> {
    const builtin = BuiltinTextureUrls.of(uri);
    if (builtin) return builtin;
    return Resources.uriResolver ? await Resources.uriResolver(uri) : uri;
  }

  /**
   * Frees everything loaded for a WebGL context (e.g. when its canvas goes away).
   * @param gl The WebGL2RenderingContext whose resources should be disposed.
   */
  static releaseContext(gl: WebGL2RenderingContext): void {
    const manager = Resources.managers.get(gl);
    if (!manager) return;
    manager.dispose();
    Resources.managers.delete(gl);
    if (Resources.currentGl === gl) Resources.currentGl = null;
  }

  /**
   * Removes a texture from its manager's cache without freeing it.
   * @param texture The Texture object whose cache entry should be removed.
   */
  static forgetTexture(texture: Texture): void {
    const uri = texture.textureUri;
    if (!uri) return;
    for (const manager of Resources.managers.values()) {
      if (manager.textures.remove(uri, texture)) return;
    }
  }

  /**
   * Reads a `.cubemap` file again after it changed: what draws with it shows the new one.
   * @param uri The file's URI.
   */
  static async reloadCubemap(uri: string): Promise<void> {
    await Promise.all([...Resources.managers.values()].map((manager) => manager.cubemaps.peek(uri)?.load()));
    CubemapVersions.changed(uri);
  }

  /**
   * Reads a baked prop's file again after it changed: the terrains and entities that draw it show the new one.
   * What was loaded is not freed: it may still be drawn until the new one is there.
   * @param uri The .prop.bin's URI.
   */
  static reloadProp(uri: string): void {
    for (const manager of Resources.managers.values()) manager.props.remove(uri);
    PropVersions.changed(uri);
  }

  /**
   * Frees every resource nobody holds, in every context.
   * @returns The total number of resources freed across all managed contexts.
   */
  static trim(): number {
    let freed = 0;
    for (const manager of Resources.managers.values()) freed += manager.trim();
    return freed;
  }

  /**
   * What every manager holds (one entry per context; `null` = no context).
   * @returns An array of ResourceManagerStats objects, one for each active context manager.
   */
  static stats(): ResourceManagerStats[] {
    return [...Resources.managers.values()].map((m) => m.stats());
  }

  /**
   * Frees everything in every context and forgets all managers.
   */
  static clear(): void {
    for (const manager of Resources.managers.values()) manager.dispose();
    Resources.managers.clear();
    Resources.currentGl = null;
  }

  /**
   * Retrieves the currently active ResourceLoader, prioritizing the custom loader if set.
   * @returns The active ResourceLoader instance.
   */
  private static get loader(): ResourceLoader {
    return Resources.customLoader ?? Resources.defaultLoader;
  }
}