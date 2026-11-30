## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| ResourceManager | /core/resources/resource-manager.ts |

This component is the central service responsible for managing, loading, caching, and disposing of all assets required by the rendering engine, including textures, cubemaps, meshes, shaders, and models. It abstracts the complexities of resource loading—whether from local files, embedded data, or built-in assets—into a unified, cache-aware interface.

It acts as a core service layer within the application architecture. It coordinates with the provided `ResourceLoader` to fetch raw data, utilizes specialized parsers (like `ObjParser` and FBX/Collada parsers) to transform raw data into usable engine objects, and maintains separate `ResourceCache` instances for different asset types, ensuring resources are loaded only once and are shared across the application context.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ResourceManagerStats` | Interface | Defines the structure for reporting usage statistics across all managed resource types. |
| `ResourceManager` | Class | Manages all engine resources. Provides methods to acquire, retrieve, and manage the lifecycle of assets. |
| `ResourceManager.cubemapKey()` | Static Method | Generates a unique string key from the six sides of an `ICubemapSides` structure for cubemap caching. |
| `getTexture(uri: string)` | Method | Acquires and returns a `Texture` instance for the given URI, utilizing the internal texture cache. |
| `getCubemap(sides: ICubemapSides)` | Method | Acquires and returns a `CubemapTexture` instance based on the provided cubemap sides. |
| `getRenderTexture(name: string)` | Method | Retrieves or creates a `RenderTexture` associated with a given name, managing its lifecycle via an internal map. |
| `getWhiteCubemap()` | Method | Returns a promise that resolves to a `CubemapTexture` initialized with white textures on all six faces. |
| `getMesh(uri: string)` | Method | Acquires and returns a `MeshData` instance for the specified URI from the mesh cache. |
| `getModel(uri: string)` | Method | Acquires and returns a `ModelData` instance for the specified URI, handling model parsing. |
| `loadBinary(uri: string)` | Method | Loads a binary file from the URI, falling back to the global `fetch` API if the configured `ResourceLoader` lacks binary loading capability. |
| `getShader(uri: string)` | Method | Acquires and returns the string content of a shader from the shader cache. |
| `setLoader(loader: ResourceLoader)` | Method | Replaces the underlying `ResourceLoader` instance used by the manager for all future resource requests. |
| `getLoader()` | Method | Returns the currently configured `ResourceLoader` instance. |
| `stats()` | Method | Returns a `ResourceManagerStats` object detailing the current usage counts for all cached resource types. |
| `trim()` | Method | Iterates through all caches and releases resources that are not currently held by any active handle, returning the count of freed resources. |
| `dispose()` | Method | Clears all internal caches and explicitly destroys all managed resources, including render textures. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `ResourceManager` initializes five distinct `ResourceCache` instances (textures, cubemaps, meshes, shaders, models). Loading logic is highly specialized: textures handle render texture checks and fallback loading; models check for FBX or COLLADA formats; and shaders check for embedded definitions before falling back to the loader. The `modelImageLoader` acts as a specialized loader to resolve textures embedded within model files.
- **Side Effects:** The component interacts with the network via `fetch` when loading binary resources if the `ResourceLoader` does not support it. It mutates internal state by managing the `renderTextures` map and the five resource caches. It calls `console.warn` upon texture loading failures.
- **Error Handling:** Texture loading failures trigger a fallback mechanism to use the "missing texture" instead of failing the scene. Model loading throws an error if the format is unrecognized. The `loadBinary` method throws an error if the HTTP response is not successful.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `fetch` (used in `loadBinary`).
- **Internal:** [ICubemapSides](/core/resources/interfaces/cubemap.md), [ObjParser](/core/parsers/obj-parser.md), [CubemapTexture](/core/textures/cubemap-texture.md), [Texture](/core/textures/texture.md), [RenderTexture](/core/textures/render-texture.md), [MeshData](/core/mesh/mesh-data.md), [ResourceCache](/core/resources/resource-cache.md), [ResourceLoader](/core/resources/resource-loader.md), [DefaultResourceLoader](/core/resources/resource-loader.md), [BuiltinTextures](/core/resources/builtin-textures.md), [EMBEDDED_SHADERS](/core/shaders/embedded-shaders.ts), [ModelData](/core/model/model-data.md), [parseModelPartUri](/core/model/model-data.md), [parseFbx](/core/parsers/fbx/fbx-parser.ts), [isCollada](/core/parsers/collada/collada-parser.ts), [isFbx](/core/parsers/fbx/fbx-reader.ts), [LoadedImage](/core/resources/resource-loader.ts).