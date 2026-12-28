import { ICubemapSides } from '../../interfaces/cubemap';
import { ObjParser } from '../../parsers/obj-parser';
import { CubemapTexture, FileCubemap } from '../../textures';
import { Texture } from '../../textures/texture';
import { RenderTexture } from '../../textures/render-texture';
import { MeshData } from '../mesh';
import { ResourceCache, ResourceCacheStats } from './resource-cache';
import { DefaultResourceLoader, ResourceLoader } from './resource-loader';
import { BuiltinTextures, BuiltinTextureUrls } from './builtin-textures';
import { EMBEDDED_SHADERS } from '../../shaders/embedded-shaders';
import { ModelData } from '../model/model-data';
import type { LoadedImage } from './resource-loader';
// Loaded when a prop is first asked for: the props module pulls in materials and GL enums.
import type { PropSet } from '../../props/prop-set';
import type { AnimationClip } from '../../animation/animation-clip';
import { AnimationClipFile } from '../../animation/tracks/animation-clip-file';
import type { ColorMaterial } from '../../materials/color-material';
import { FbxReader } from '../../parsers/fbx/fbx-reader';
import { FbxParser } from '../../parsers/fbx/fbx-parser';
import { ColladaParser } from '../../parsers/collada/collada-parser';
import { ObjModelParser } from '../../parsers/obj/obj-model-parser';
import { GltfParser } from '../../parsers/gltf/gltf-parser';
import { ModelPartUri } from '../model/model-part-uri';

/**
 * @interface ResourceManagerStats
 * @description Statistics structure detailing the usage counts for various resource types.
 */
export interface ResourceManagerStats {
  textures: ResourceCacheStats;
  cubemaps: ResourceCacheStats;
  meshes: ResourceCacheStats;
  shaders: ResourceCacheStats;
  models: ResourceCacheStats;
  props: ResourceCacheStats;
  materials: ResourceCacheStats;
  animations: ResourceCacheStats;
}

/**
 * The resources of one WebGL context: textures, cubemaps, OBJ meshes and
 * shader sources, each in its own ResourceCache.
 *
 * GL objects belong to the context that created them, so each context has
 * its own manager (see `Resources.for`). Everything is loaded
 * through one replaceable ResourceLoader.
 * @class ResourceManager
 */
export class ResourceManager {
  readonly textures: ResourceCache<Texture>;
  readonly cubemaps: ResourceCache<CubemapTexture>;
  readonly meshes: ResourceCache<MeshData>;
  readonly shaders: ResourceCache<string>;
  /** Imported model files (FBX), parsed once and shared by every copy placed. */
  readonly models: ResourceCache<ModelData>;
  /** Baked props (.prop.bin from the editor): meshes, atlas and numbers, shared by every terrain entry using one. */
  readonly props: ResourceCache<PropSet>;
  /** Material files (.mat), one material shared by every renderer naming it. */
  readonly materials: ResourceCache<ColorMaterial>;
  /** Animation files (.anim), shared by every Animator playing one. */
  readonly animations: ResourceCache<AnimationClip>;

  private readonly objParser = new ObjParser();
  /** Textures cameras render into, by URI. They live until `dispose()`. */
  private readonly renderTextures = new Map<string, RenderTexture>();
  /** Serves built-in textures from their data URLs, whatever the host loader. */
  private readonly builtinLoader = new DefaultResourceLoader(async (uri) => BuiltinTextureUrls.of(uri) ?? uri);
  /** Loads the magenta "missing" image whatever the URI. */
  private readonly missingLoader = new DefaultResourceLoader(async () => BuiltinTextureUrls.of(BuiltinTextures.missing)!);

  /**
   * Creates an instance of ResourceManager.
   * @param {WebGL2RenderingContext | null} gl - The WebGL 2 rendering context for this manager.
   * @param {ResourceLoader} loader - The primary resource loader implementation.
   */
  constructor(
    readonly gl: WebGL2RenderingContext | null,
    private loader: ResourceLoader,
  ) {
    this.textures = new ResourceCache<Texture>({
      load: async (uri) => {
        if (RenderTexture.isUri(uri)) return this.getRenderTexture(uri);
        const texture = new Texture(this.requireGl(uri), uri);
        texture.loader = this.imageLoaderFor(uri);
        try {
          await texture.load();
        } catch (error) {
          // Like Unity: show magenta instead of failing the whole scene. The
          // texture keeps its URI, so saving the scene keeps the reference.
          console.warn(`Texture ${uri} could not be loaded; using the missing texture.`, error);
          texture.loader = this.missingLoader;
          await texture.load();
        }
        return texture;
      },
      // Render textures belong to `renderTextures`, not to the cache.
      dispose: (texture) => { if (!(texture instanceof RenderTexture)) texture.destroy(); },
    });
    this.cubemaps = new ResourceCache<CubemapTexture>({
      load: async (key) => {
        const texture = key.includes('|')
          ? new CubemapTexture(this.requireGl(key), key.split('|'))
          : new FileCubemap(this.requireGl(key), key, { loadText: (uri) => this.loader.loadText(uri), loadImage: (uri) => this.loadImage(uri) });
        await texture.load();
        return texture;
      },
      dispose: (texture) => texture.destroy(),
    });
    this.meshes = new ResourceCache<MeshData>({
      load: async (uri) => this.objParser.parse(await this.loader.loadText(uri)) as MeshData,
    });
    this.models = new ResourceCache<ModelData>({
      load: async (uri) => {
        const buffer = await this.loadBinary(uri);
        if (GltfParser.isGltfOrGlb(buffer)) return GltfParser.parse(buffer);
        if (FbxReader.isFbx(buffer)) return FbxParser.parse(buffer);
        if (ColladaParser.isCollada(buffer)) return ColladaParser.parse(new TextDecoder('utf-8').decode(buffer));
        if (ObjModelParser.isObj(buffer)) return ObjModelParser.parse(new TextDecoder('utf-8').decode(buffer));
        throw new Error(`${uri} is not a model format the engine reads (glTF/GLB, FBX 7.x, COLLADA, OBJ).`);
      },
    });
    this.props = new ResourceCache<PropSet>({
      load: async (uri) => {
        const { PropSets } = await import('../../props/prop-set');
        return PropSets.load(this.requireGl(uri), await this.loadBinary(uri), uri);
      },
      dispose: (set) => {
        if (this.gl) void import('../../props/prop-set').then(({ PropSets }) => PropSets.dispose(this.gl!, set));
      },
    });
    this.materials = new ResourceCache<ColorMaterial>({
      load: async (uri) => {
        const { MaterialAssets } = await import('../../materials/material-assets');
        return MaterialAssets.parse(await this.loader.loadText(uri), uri);
      },
    });
    this.animations = new ResourceCache<AnimationClip>({
      load: async (uri) => AnimationClipFile.toClip(AnimationClipFile.read(await this.loader.loadText(uri))),
    });
    this.shaders = new ResourceCache<string>({
      // The engine's own shaders are embedded; anything else is loaded.
      load: async (uri) => EMBEDDED_SHADERS[uri] ?? this.loader.loadText(uri),
    });
  }

  /**
   * The cache key of a cubemap: its six face URIs.
   * @param {ICubemapSides} sides - An object containing the URIs for the six cubemap faces.
   * @returns {string} A string key composed of the six face URIs joined by '|'.
   */
  static cubemapKey(sides: ICubemapSides): string {
    const { right, left, up, bottom, front, back } = sides;
    return [right, left, up, bottom, front, back].join('|');
  }

  /**
   * Shortcuts that load (or reuse) a resource without holding it: it stays
   * shared and cached until `trim()`/`dispose()`. Hold a handle from the
   * caches (`textures.acquire`) when you own a resource.
   * @param {string} uri - The URI of the texture to retrieve.
   * @returns {Promise<Texture>} A promise that resolves to the shared Texture instance.
   */
  async getTexture(uri: string): Promise<Texture> {
    return ResourceManager.peekValue(await this.textures.acquire(uri));
  }

  /**
   * Retrieves a shared Cubemap resource.
   * @param {ICubemapSides} sides - The sides defining the cubemap faces.
   * @returns {Promise<CubemapTexture>} A promise that resolves to the shared CubemapTexture instance.
   */
  async getCubemap(sides: ICubemapSides): Promise<CubemapTexture> {
    return ResourceManager.peekValue(await this.cubemaps.acquire(ResourceManager.cubemapKey(sides)));
  }

  /** The cubemap of a `.cubemap` file, shared. */
  async getCubemapFile(uri: string): Promise<CubemapTexture> {
    return ResourceManager.peekValue(await this.cubemaps.acquire(uri));
  }

  /**
   * The render texture called `name` (or with that `rendertexture://` URI),
   * created empty the first time. Cameras render into it; materials load it
   * like any texture.
   * @param {string} name - The logical name of the render texture.
   * @returns {RenderTexture} The existing or newly created RenderTexture instance.
   */
  getRenderTexture(name: string): RenderTexture {
    const uri = RenderTexture.uriOf(name);
    let texture = this.renderTextures.get(uri);
    if (!texture) {
      texture = new RenderTexture(this.requireGl(uri), uri);
      this.renderTextures.set(uri, texture);
    }
    return texture;
  }

  /**
   * A cubemap with the built-in white texture on all six faces.
   * @returns {Promise<CubemapTexture>} A promise that resolves to the white cubemap.
   */
  getWhiteCubemap(): Promise<CubemapTexture> {
    const w = BuiltinTextures.white;
    return this.getCubemap({ right: w, left: w, up: w, bottom: w, front: w, back: w });
  }

  /**
   * Retrieves a shared MeshData resource.
   * @param {string} uri - The URI of the mesh data to retrieve.
   * @returns {Promise<MeshData>} A promise that resolves to the shared MeshData instance.
   */
  async getMesh(uri: string): Promise<MeshData> {
    return ResourceManager.peekValue(await this.meshes.acquire(uri));
  }

  /**
   * The model file at `uri` (without a `#part` fragment), loaded and parsed once.
   * @param {string} uri - The URI of the model file.
   * @returns {Promise<ModelData>} A promise that resolves to the shared ModelData instance.
   */
  async getModel(uri: string): Promise<ModelData> {
    return ResourceManager.peekValue(await this.models.acquire(uri.split('#')[0]));
  }

  /** The clip of an animation file (.anim), shared. */
  async getAnimation(uri: string): Promise<AnimationClip> {
    return ResourceManager.peekValue(await this.animations.acquire(uri));
  }

  /**
   * Loads (or reuses) a baked prop.
   * @param {string} uri - The URI of the .prop.bin file (e.g. `asset://<id>`).
   * @returns {Promise<PropSet>} A promise that resolves to the shared prop.
   */
  async getProp(uri: string): Promise<PropSet> {
    return ResourceManager.peekValue(await this.props.acquire(uri));
  }

  /**
   * Loads a binary file through the loader (or `fetch` when the loader has no `loadBinary`).
   * @param {string} uri - The URI of the binary file.
   * @returns {Promise<ArrayBuffer>} A promise that resolves to the file content as an ArrayBuffer.
   */
  async loadBinary(uri: string): Promise<ArrayBuffer> {
    if (this.loader.loadBinary) return this.loader.loadBinary(uri);
    const response = await fetch(uri);
    if (!response.ok) throw new Error(`Failed to load ${uri} (HTTP ${response.status})`);
    return response.arrayBuffer();
  }

  /**
   * Loads an image the way textures do, without making one: built-in images
   * from their data URLs, a model's own images from the model, the rest
   * through the loader.
   * @param {string} uri - The URI of the image.
   * @returns {Promise<LoadedImage>} A promise that resolves to the image.
   */
  async loadImage(uri: string): Promise<LoadedImage> {
    return this.imageLoaderFor(uri).loadImage(uri);
  }

  /** Which loader an image URI goes through. */
  private imageLoaderFor(uri: string): ResourceLoader {
    if (BuiltinTextureUrls.of(uri)) return this.builtinLoader;
    return ModelPartUri.parse(uri)?.kind === 'image' ? this.modelImageLoader : this.loader;
  }

  /**
   * Serves `<model>#image/N` textures from the images embedded in a model file.
   * @private
   * @type {ResourceLoader}
   */
  private readonly modelImageLoader: ResourceLoader = {
    loadText: (uri) => this.loader.loadText(uri),
    loadImage: async (uri): Promise<LoadedImage> => {
      const part = ModelPartUri.parse(uri)!;
      const image = (await this.getModel(part.modelUri)).images[part.index];
      if (!image) throw new Error(`${uri}: the model has no image ${part.index}.`);
      if (image.data) return createImageBitmap(new Blob([image.data as BlobPart], { type: image.mimeType }));
      // An external file: only resolvable next to a model with a real URL path.
      if (image.path && /^(https?:|\/|\.)/.test(part.modelUri)) {
        return this.loader.loadImage(new URL(image.path, new URL(part.modelUri, location.href)).href);
      }
      throw new Error(`${uri}: the image "${image.path}" is a separate file; place the model with instantiateModel's resolveImage.`);
    },
  };

  /**
   * Retrieves a shared shader source string.
   * @param {string} uri - The URI of the shader source.
   * @returns {Promise<string>} A promise that resolves to the shader source code.
   */
  async getShader(uri: string): Promise<string> {
    return ResourceManager.peekValue(await this.shaders.acquire(uri));
  }

  /**
   * Retrieves the value from a resource handle and releases the handle.
   * @template V
   * @param {{ value: V; release(): void }} handle - The resource handle acquired from a cache.
   * @returns {V} The stored resource value.
   * @private
   */
  private static peekValue<V>(handle: { value: V; release(): void }): V {
    handle.release();
    return handle.value;
  }

  /**
   * Replaces the loader for resources loaded from now on.
   * @param {ResourceLoader} loader - The new resource loader implementation.
   */
  setLoader(loader: ResourceLoader): void {
    this.loader = loader;
  }

  /**
   * Gets the currently active resource loader.
   * @returns {ResourceLoader} The current resource loader.
   */
  getLoader(): ResourceLoader {
    return this.loader;
  }

  /**
   * Retrieves the current statistics for all managed resources.
   * @returns {ResourceManagerStats} An object containing the usage statistics for all resource types.
   */
  stats(): ResourceManagerStats {
    return {
      textures: this.textures.stats(),
      cubemaps: this.cubemaps.stats(),
      meshes: this.meshes.stats(),
      shaders: this.shaders.stats(),
      models: this.models.stats(),
      props: this.props.stats(),
      materials: this.materials.stats(),
      animations: this.animations.stats(),
    };
  }

  /**
   * Disposes every resource nobody holds. Returns how many were freed.
   * @returns {number} The total count of resources that were successfully freed.
   */
  trim(): number {
    return this.textures.trim() + this.cubemaps.trim() + this.meshes.trim() + this.shaders.trim() + this.models.trim() + this.props.trim() + this.materials.trim() + this.animations.trim();
  }

  /**
   * Disposes everything (e.g. when the context goes away). Clears all caches and render textures.
   */
  dispose(): void {
    this.textures.clear();
    this.cubemaps.clear();
    this.meshes.clear();
    this.shaders.clear();
    this.models.clear();
    this.props.clear();
    this.materials.clear();
    this.animations.clear();
    for (const texture of this.renderTextures.values()) texture.destroy();
    this.renderTextures.clear();
  }

  /**
   * Ensures a WebGL context is available before attempting to load a resource requiring GL objects.
   * @param {string} what - A descriptive string of the resource being loaded.
   * @returns {WebGL2RenderingContext} The known WebGL context.
   * @throws {Error} If no WebGL context has been provided to the manager.
   */
  private requireGl(what: string): WebGL2RenderingContext {
    if (!this.gl) {
      throw new Error(`Cannot load ${what}: no WebGL context is known yet.`);
    }
    return this.gl;
  }
}