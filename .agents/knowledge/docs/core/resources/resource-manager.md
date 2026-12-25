# ResourceManager (`core/resources/resource-manager.ts`)

This file manages the lifecycle, loading, and caching of all core engine assets, including textures, models, shaders, and materials, scoped to a single WebGL context.

## Look here to
- How do I retrieve a shared `MeshData` instance from a URI?
- Where is the logic to load a model file, supporting FBX, COLLADA, and OBJ formats?
- How can I get a specific `RenderTexture` by its logical name?
- What is the process for loading a texture, including fallback to a missing texture?
- How do I handle loading embedded images within a model file?
- Where can I find the statistics on how many resources of each type are currently loaded?

## Not here
- The definition of the `ResourceLoader` interface or its implementation details ([index.ts](/index.md)).
- The specific implementation of texture loading from disk or network ([textures/texture.ts](/textures/texture.md)).
- The structure of the `PropSet` data ([props/prop-set.ts](/props/prop-set.md)).

## How it works
### Initializing ResourceManager
1. The `ResourceManager` constructor is called with a `WebGL2RenderingContext` (`gl`) and a `ResourceLoader`.
2. It initializes eight distinct `ResourceCache` instances (textures, cubemaps, meshes, shaders, models, props, materials, animations), each configured with a specific loading strategy.
3. The `textures` cache uses a custom loader that checks if the URI is a `RenderTexture` URI; if not, it attempts to load the texture, falling back to `missingLoader` on load failure.
4. The `models` cache uses `loadBinary` to fetch data, then checks the buffer type (FBX, COLLADA, OBJ) to dispatch to the correct parser.

### Retrieving a Texture
1. Call `getTexture(uri)`.
2. This calls `this.textures.acquire(uri)`, which uses the texture cache's load logic.
3. `ResourceManager.peekValue` is used to retrieve the result and automatically release the handle.

### Retrieving a Model
1. Call `getModel(uri)`.
2. This calls `this.models.acquire(uri.split('#')[0])`, ensuring the fragment part is stripped for caching.
3. The cache's load function calls `loadBinary(uri)` to get the raw buffer.
4. The buffer is inspected using `FbxReader.isFbx`, `ColladaParser.isCollada`, or `ObjModelParser.isObj` to determine the correct parser.

### Loading a Binary File
1. Call `loadBinary(uri)`.
2. It first checks if the provided `this.loader` has a `loadBinary` method; if so, it uses it.
3. Otherwise, it falls back to using the global `fetch(uri)` API.

### Loading an Embedded Model Image
1. The private `modelImageLoader` is used when `ModelPartUri.parse(uri)` identifies an embedded image.
2. It first calls `getModel(part.modelUri)` to get the parent model data.
3. It retrieves the image data from the model's `images` array.
4. If the image has data, it creates an `ImageBitmap`; otherwise, if it has a path, it recursively calls `this.loader.loadImage` using a constructed URL.

## Changing it
### Modifying Model Format Support
1. Add logic to the `models` cache's `load` function to check for a new model format signature.
2. Implement or integrate a parser for the new format, ensuring it can handle binary or text input as required.
3. Update `loadBinary` if the new format requires a different loading mechanism than the current binary/fetch fallback.

### Changing Texture Loading Fallback Behavior
1. Modify the `load` function within the `textures` cache initialization.
2. Change the condition under which `console.warn` is logged or modify the logic that switches the texture's loader to `this.missingLoader`.

## Contracts & pitfalls
- The `ResourceManager` requires a valid `WebGL2RenderingContext` (`this.gl`) to be set before any resource requiring GL objects (like textures or meshes) can be loaded, otherwise `requireGl` throws.
- `getTexture` and `getCubemap` only return the value after acquiring and immediately releasing the handle via `peekValue`; they do not retain ownership.
- The `models` cache strips `#part` fragments from URIs when acquiring resources, meaning `getModel("model.fbx#part1")` and `getModel("model.fbx")` resolve to the same shared `ModelData`.
- The `modelImageLoader` relies on the model URI being resolvable relative to the current location (`location.href`) if the image path is not absolute.
- The `props` cache's `dispose` method requires asynchronous execution to call `PropSets.dispose` if `this.gl` is available.

## Configuration
No configuration.
