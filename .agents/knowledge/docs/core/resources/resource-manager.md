# ResourceManager (`core/resources/resource-manager.ts`)

This file manages the lifecycle, loading, and caching of all core engine assets, including textures, models, materials, and animations, scoped to a single WebGL context.

## Look here to
- How do I load a model file using glTF, FBX, COLLADA, or OBJ?
- Where is the logic for handling texture loading failures by substituting a missing texture?
- How can I retrieve a shared `PropSet` or `ColorMaterial` instance by its URI?
- What is the flow for loading an image embedded within a model file?
- How do I ensure a WebGL context is available before loading a resource that requires it?

## Not here
- The specific implementation details of parsing formats are in the respective parsers ([parsers/obj-parser.ts](/parsers/obj-parser.md), [parsers/fbx/fbx-parser.ts](/parsers/fbx/fbx-parser.md), etc.).
- The definition of resource statistics is detailed in `ResourceManagerStats` interface.
- The specific logic for loading built-in textures is handled by `DefaultResourceLoader` using [interfaces/cubemap.ts](/interfaces/cubemap.md) and [shaders/embedded-shaders.ts](/shaders/embedded-shaders.md).

## How it works
### Resource Initialization
1. The `ResourceManager` is constructed with a `WebGL2RenderingContext` (`gl`) and a primary `ResourceLoader`.
2. Each resource type (textures, cubemaps, meshes, etc.) is initialized within a `ResourceCache`.
3. For `textures`, the load function checks if the URI is a `RenderTexture` URI; if so, it calls `getRenderTexture`. Otherwise, it creates a `Texture`, attempts to load it, and falls back to `missingLoader` upon failure.
4. For `models`, the load function attempts to load the binary data and checks the format (glTF/GLB, FBX, COLLADA, OBJ) to select the correct parser.
5. For `props`, the load function imports and calls `PropSets.load` from [props/prop-set.ts](/props/prop-set.md).

### Retrieving Resources
1. To get a texture, `getTexture(uri)` acquires the resource from `textures` cache and returns the value via `peekValue`.
2. To get a model, `getModel(uri)` acquires the resource from `models` cache, stripping any `#part` fragment from the URI before acquisition.
3. To get a render texture, `getRenderTexture(name)` checks the internal `renderTextures` Map; if missing, it creates and stores a new `RenderTexture` instance.

### Resource Cleanup
1. `trim()` iterates over all caches, calling `trim()` on each to free resources not currently held.
2. `dispose()` clears all caches and explicitly destroys every `RenderTexture` stored in `renderTextures`.

## Changing it
### Modifying Model Loading Formats
1. Update the `load` function within the `models` `ResourceCache` constructor.
2. Add a check for the new binary format type.
3. Implement the necessary parsing logic, potentially requiring a new parser class and updating the `models` cache load function to use it.

### Changing Texture Failure Behavior
1. Modify the `load` function within the `textures` `ResourceCache` constructor.
2. Change the `catch` block logic to use a different fallback mechanism or logging instead of substituting the missing texture.

## Contracts & pitfalls
- Resources are managed per WebGL context; multiple contexts require separate `ResourceManager` instances.
- Resources are shared across the application via the caches; developers must use `acquire()` and `peekValue()` to manage handles correctly.
- `RenderTexture` instances are managed separately in `renderTextures` and are not tracked by the main caches.
- The `modelImageLoader` relies on `ModelPartUri.parse(uri)` succeeding for embedded image loading.
- `requireGl(what)` will throw if the manager is used before the `gl` context is set in the constructor.

## Configuration
No configuration.
