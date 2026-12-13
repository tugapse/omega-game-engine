# Resources (`src/core/resources/resources.ts`)

This file manages the lifecycle and access points for all engine resources, specifically tying resource management to individual WebGL rendering contexts.

## Look here to
- How do I get the resource manager for a specific WebGL context?
- Where is the global mechanism to replace the default file loader?
- How can I force the engine to clean up all resources associated with a specific GL context?
- What is the flow for resolving a URI before it is loaded by the loader?
- How do I globally clear all cached resources across all contexts?

## Not here
- The definition of a single resource type: see [textures/texture.md](/textures/texture.md).
- The implementation details of the resource manager itself: see [core/resources/resource-manager.md](/core/resources/resource-manager.md).
- The implementation of the default resource loader: see [core/resources/resource-loader.md](/core/resources/resource-loader.md).

## How it works
### Getting a Resource Manager
1. Call `Resources.for(gl?)`.
2. If `gl` is provided, it becomes `Resources.currentGl`.
3. Check `Resources.managers` for an existing manager keyed by `gl` or `Resources.currentGl`.
4. If not found, a new `ResourceManager` is instantiated using `Resources.loader` and stored in `Resources.managers`.
5. The manager instance is returned.

### Resolving a URI
1. Call `Resources.resolveUri(uri)`.
2. Check if `builtinTextureUrl(uri)` returns a value; if so, return the built-in URL immediately.
3. If no built-in URL, check if `Resources.uriResolver` is set.
4. If a resolver exists, await `Resources.uriResolver(uri)` and return the result.
5. Otherwise, return the original `uri`.

### Releasing a Context
1. Call `Resources.releaseContext(gl)`.
2. Retrieve the manager associated with `gl` from `Resources.managers`.
3. If found, call `manager.dispose()` and remove the entry from `Resources.managers`.
4. If the released context was `Resources.currentGl`, set `Resources.currentGl` to `null`.

## Changing it
### Injecting a Custom Resource Loader
1. Implement a class conforming to `ResourceLoader`.
2. Call `Resources.setLoader(myCustomLoader)` to replace the default loader.
3. This change automatically updates all existing `ResourceManager` instances via `manager.setLoader(Resources.loader)`.

### Modifying URI Pre-processing
1. Implement a function conforming to `UriResolver`.
2. Call `Resources.setUriResolver(myCustomResolver)` to intercept and rewrite URIs before loading.
3. Setting the resolver to `null` restores the default URI resolution behavior.

## Contracts & pitfalls
- `ResourceManager` instances are bound to a specific `WebGL2RenderingContext` (`gl`); GL objects belong to that context.
- `Resources.currentGl` tracks the most recently used context, which is used as a fallback for `Resources.for()` if no `gl` is passed.
- `Resources.setLoader()` modifies all existing managers; ensure the new loader is compatible with existing resource states.
- `Resources.forgetTexture(texture)` iterates over *all* managers; if a texture is held by multiple contexts, this call may not fully remove it from all caches if the texture object itself is shared across contexts.

## Configuration
No configuration.
