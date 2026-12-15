# ResourceManager (`core/resources/resource-manager.ts`)

This file manages the lifecycle, loading, and caching of all core assets within a single WebGL context, including textures, meshes, models, and shaders.

## Look here to
- How to load a texture, ensuring render textures are handled correctly?
- Where is the logic to load FBX vs. COLLADA model files?
- How do I get a shared, non-owning reference to a loaded resource like a mesh or texture?
- What is the process for disposing of all cached resources when the context is destroyed?
- How to load a binary file if the primary loader lacks a `loadBinary` method?

## Not here
- The definition of resource statistics structures: see `ResourceManagerStats` interface.
- The specific implementation details of how individual resources are loaded: see `ResourceLoader` or `ObjParser`.
- The logic for parsing specific file formats: see [parsers/fbx/fbx-parser.ts](/parsers/fbx/fbx-parser.md) or [parsers/collada/collada-parser.ts](/parsers/collada/collada-parser.md).
- The definition of the resource cache mechanism itself: see `ResourceCache`.

## How it works
### Initialization and Caching
1. The `ResourceManager` is constructed with a `WebGL2RenderingContext` (`gl`) and a `ResourceLoader`.
2. Six distinct `ResourceCache` instances are initialized: `textures`, `cubemaps`, `meshes`, `shaders`, `models`, and `props`.
3. **Texture Loading Flow:** When `textures.load(uri)` is called:
    a. If `uri` is a render texture URI, `getRenderTexture(uri)` is called to retrieve or create the `RenderTexture`.
    b. Otherwise, a `Texture` is created, and its loader is determined (using `builtinLoader` if it's a built-in, or `modelImageLoader` if it's an image part of a model, otherwise the primary `loader`).
    c. The texture attempts to load; if it fails, a warning is logged, and the texture's loader is switched to `missingLoader` to ensure it displays the magenta placeholder.
4. **Model Loading Flow:** When `models.load(uri)` is called:
    a. The binary content is loaded via `loadBinary(uri)`.
    b. The content is checked using `isFbx(buffer)` or `isCollada(buffer)`.
    c. If FBX, `parseFbx(buffer)` is used; if COLLADA, the decoded buffer is passed to `parseCollada`.
5. **Prop Loading Flow:** When `props.load(uri)` is called:
    a. `loadBinary(uri)` retrieves the binary data.
    b. The module `../../props/prop-set` is dynamically imported to execute `loadPropSet(gl, binary, uri)`.

### Resource Retrieval Flow
1. To get a shared resource (e.g., `getMesh(uri)`), the resource cache is acquired using `acquire(uri)`.
2. The resulting handle is passed to `ResourceManager.peekValue()`, which executes `handle.release()` and returns the stored value.
3. Render textures are retrieved via `getRenderTexture(name)`, which checks the internal `renderTextures` Map first, creating a new `RenderTexture` if absent.

## Changing it
### Modifying Texture Loading Fallback
1. Locate the `textures` cache initialization in the constructor.
2. Modify the `catch` block within the texture loading lambda to change the fallback behavior (e.g., logging a different message or using a different placeholder).
3. Ensure the `missingLoader` is correctly configured if the fallback needs to point to a different asset.

### Changing Model Format Support
1. Locate the `models` cache initialization in the constructor.
2. Add a new conditional check (e.g., `if (isNewFormat(buffer))`) before the existing `isFbx` and `isCollada` checks.
3. Implement the corresponding parsing logic, ensuring the new parser function is available and returns `ModelData`.

### Altering Prop Disposal Logic
1. Locate the `props` cache initialization in the constructor.
2. Modify the `dispose` function to change how `disposePropSet` is called, potentially by changing the context check or the way the module is imported.
3. Verify that the `gl` context is available when `dispose` is called, as it relies on `this.gl!`.

## Contracts & pitfalls
- **GL Context Dependency:** Any operation requiring GL objects (e.g., texture creation, `requireGl`) will throw if `this.gl` is null during construction or operation.
- **Resource Ownership:** Resources must be acquired via `acquire()` and released via `peekValue()` or `trim()` to prevent memory leaks.
- **Render Texture Lifetime:** Render textures are managed separately in `renderTextures` and persist until `dispose()` is called, regardless of cache usage.
- **Model URI Parsing:** When loading models, the URI must be stripped of any `#part` fragment before being used as the cache key (`uri.split('#')[0]`).
- **Model Image Loading:** The `modelImageLoader` requires that external images referenced within a model part have a resolvable path structure (`/^(https?:|\/|\.)/.test(part.modelUri)`), otherwise, it throws an error requiring manual intervention.

## Configuration
No configuration.
