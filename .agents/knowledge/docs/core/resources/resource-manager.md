# ResourceManager (`src/core/resources/resource-manager.ts`)

This file manages the lifecycle, loading, and caching of all core assets within a single WebGL context, including textures, models, shaders, and materials.

## Look here to
- How to load a specific model file (e.g., glTF, FBX, OBJ) into the cache.
- Where to find the logic for loading textures, including handling missing textures.
- How to retrieve a shared, pre-existing resource like a mesh or animation clip.
- How to get a render texture by a logical name for camera rendering.
- What to do to release resources that are no longer needed (trimming/disposing).

## Not here
- The definition of the specific resource types (e.g., `Texture`, `ModelData`): see [textures/texture.md](/textures/texture.md) or [../mesh/mesh.md).
- The specific parsing logic for formats like FBX or glTF: see [parsers/fbx/fbx-parser.ts](/parsers/fbx/fbx-parser.ts) or [parsers/gltf/gltf-parser.ts](/parsers/gltf/gltf-parser.ts).
- The structure of the loaded props: see [props/prop-set.ts](/props/prop-set.md).

## How it works
### Resource Loading Flow (General)
1. A request is made for a resource (e.g., `getMesh(uri)`).
2. The request goes through the respective `ResourceCache` (e.g., `this.meshes`).
3. If the resource is not cached, the cache's `load` function is executed.
4. The `load` function uses the `loader` (or specialized loaders like `this.imageLoaderFor(uri)`) to fetch data (text or binary).
5. Data is parsed using the appropriate parser (e.g., `this.objParser.parse(...)` for meshes).
6. The resulting resource is stored in the cache and returned to the caller.

### Texture Loading Flow
1. `this.textures.load(uri)` is called.
2. If `uri` is a `RenderTexture` URI, `this.getRenderTexture(uri)` is called to retrieve an existing instance.
3. Otherwise, a new `Texture` is created.
4. The texture attempts to load using `texture.load()`.
5. If loading fails, a warning is logged, and the texture's loader is swapped to `this.missingLoader` before reloading.

### Model Loading Flow
1. `this.models.load(uri)` is called.
2. `this.loadBinary(uri)` fetches the raw binary data.
3. The data type is checked sequentially: glTF/GLB $\rightarrow$ FBX $\rightarrow$ COLLADA $\rightarrow$ OBJ.
4. The corresponding parser is called based on the format identified.

### Render Texture Creation Flow
1. `getRenderTexture(name)` is called.
2. It checks `this.renderTextures` map using the URI derived from `name`.
3. If absent, a new `RenderTexture` is instantiated using `this.requireGl(uri)` and stored in the map.

## Changing it
### Modifying Model Format Support
1. Add a new check case within `this.models` cache `load` function to identify the new model format from the binary buffer.
2. Implement or integrate the necessary parser for the new format.
3. Ensure the new parser adheres to the expected input/output structure for `ModelData`.

### Changing Texture Failure Behavior
1. Modify the `try...catch` block within the `this.textures` cache `load` function.
2. Adjust the logic for when `texture.loader` is swapped to `this.missingLoader`.
3. Update the associated warning message or fallback mechanism if the desired behavior changes.

## Contracts & pitfalls
- The `ResourceManager` requires a valid `WebGL2RenderingContext` (`this.gl`) to be set before any resource requiring GL objects (textures, meshes) can be loaded, enforced by `requireGl`.
- Resource handles must be explicitly released via `peekValue` or the cache's `trim()`/`dispose()` to prevent memory leaks, as resources are shared.
- Model loading relies on a strict sequence of format detection (glTF/GLB $\rightarrow$ FBX $\rightarrow$ COLLADA $\rightarrow$ OBJ). If a file matches multiple formats, the order of checks determines the outcome.
- The `modelImageLoader` assumes that if an image path is present in a model part, it is either embedded or resolvable relative to the model's URI path.

## Configuration
No configuration.
