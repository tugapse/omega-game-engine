# ResourceManager (`core/resources/resource-manager.ts`)

This class manages and caches all loaded assets for a single WebGL context, including textures, cubemaps, meshes, shaders, and models, using specialized resource caches.

## Look here to
- How to load a texture, ensuring fallback to a missing texture if loading fails?
- Where is the logic to load binary model files (FBX or COLLADA)?
- How do I get a shared, cached instance of a specific model file?
- What is the difference between `getTexture` and directly accessing the texture cache?
- How should I handle rendering into a specific named render texture?
- How can I replace the underlying resource loading mechanism dynamically?

## Not here
- The definition of resource loading strategies: handled by `ResourceLoader` ([core/resources/resource-loader.md]).
- The structure of a cubemap: defined in `ICubemapSides` ([interfaces/cubemap.md]).
- The specific parsing logic for FBX or COLLADA: handled by parsers ([parsers/fbx/fbx-parser.ts](/parsers/fbx/fbx-parser.md), [parsers/collada/collada-parser.ts](/parsers/collada/collada-parser.md)).

## How it works
### Loading a Texture
1. Call `textures.acquire(uri)`: Checks the cache for the texture URI.
2. If not found, the `load` function executes:
    a. Checks if `uri` is a render texture URI using `isRenderTextureUri(uri)`. If so, calls `getRenderTexture(uri)`.
    b. If not a render texture, creates a new `Texture` instance.
    c. Determines the appropriate loader (`builtinLoader`, `modelImageLoader`, or `loader`) based on the URI type.
    d. Attempts `texture.load()`.
    e. If loading fails, logs a warning and retries loading using `missingLoader`.
3. The acquired handle is returned, and `peekValue` releases the handle.

### Loading a Model
1. Call `models.acquire(uri.split('#')[0])`: Checks the cache for the base model URI.
2. If not found, the `load` function executes:
    a. Calls `loadBinary(uri)` to fetch the raw binary data.
    b. Checks if the buffer is FBX using `isFbx(buffer)`; if so, calls `parseFbx(buffer)`.
    c. Checks if the buffer is COLLADA using `isCollada(buffer)`; if so, decodes and calls `parseCollada()`.
    d. Throws an error if the format is unsupported.

### Loading a Mesh
1. Call `meshes.acquire(uri)`: Checks the cache for the mesh URI.
2. If not found, the `load` function executes:
    a. Calls `loader.loadText(uri)` to get the OBJ file content.
    b. Parses the text content using `objParser.parse()`.

### Loading a Shader
1. Call `shaders.acquire(uri)`: Checks the cache for the shader URI.
2. If not found, the `load` function executes:
    a. Checks if the URI exists in `EMBEDDED_SHADERS`; if so, returns the embedded string.
    b. Otherwise, calls `loader.loadText(uri)` to load the shader source.

### Getting a Render Texture
1. Call `getRenderTexture(name)`: Converts the name to a URI using `renderTextureUri(name)`.
2. Checks the internal `renderTextures` Map for the URI.
3. If missing, creates a new `RenderTexture` using `requireGl(uri)` and stores it in the map.

## Changing it
### Changing the fallback texture behavior
1. Modify the `catch` block within the `textures.load` function in the `ResourceManager` constructor.
2. Adjust the logic that sets `texture.loader = this.missingLoader;` to change which loader is used upon failure.

### Implementing support for a new model format (e.g., GLTF)
1. Add a check in the `models.load` function to identify the new format (e.g., `isGltf(buffer)`).
2. Implement or integrate a new parser function (e.g., `parseGltf(buffer)`).
3. Update the error message in `models.load` to reflect the new supported formats.

### Modifying how external model images are resolved
1. Update the `modelImageLoader.loadImage` implementation.
2. Change the condition `if (image.path && /^(https?:|\/|\.)/.test(part.modelUri))` to alter when external paths are attempted.
3. If changing the path resolution logic, ensure the `ResourceLoader` used by the model image loader is correctly configured.

## Contracts & pitfalls
- The `ResourceManager` requires a valid `WebGL2RenderingContext` (`this.gl`) to be set before any resource loading that requires GL objects (e.g., textures, cubemaps). Calling `requireGl(what)` without a context will throw.
- `getTexture` and `getCubemap` return a `peekValue` handle, which immediately releases the cache handle; the caller must hold a handle from `textures.acquire()` or `cubemaps.acquire()` if they intend to keep the resource loaded.
- `getRenderTexture(name)` creates a texture that persists in the internal `renderTextures` Map until `dispose()` is called, regardless of cache usage.
- The `modelImageLoader` relies on `location.href` being set correctly when resolving relative paths within embedded model images.
- The `trim()` method only frees resources that are not currently held by an active handle acquired via `acquire()`.

## Configuration
No configuration.
