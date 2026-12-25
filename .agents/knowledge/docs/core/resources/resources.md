# Resources (`src/core/resources/resources.ts`)

This file manages the lifecycle, loading, and caching of engine resources, primarily textures, scoped to specific WebGL rendering contexts.

## Look here to
- How do I get the resource manager associated with a specific WebGL context?
- Where can I change the global mechanism for how URIs are resolved before loading?
- How do I globally replace the resource loader used by all active resource managers?
- What is the correct way to dispose of all resources for a specific WebGL context?
- How can I manually remove a texture from a manager's cache without freeing the underlying resource?
- How do I check the current memory/resource usage across all active contexts?

## Not here
- The definition of a `Texture` object: see [textures/texture.md](/textures/texture.md).
- The implementation details of the `ResourceManager`: see [core/resources/resource-manager.md](/core/resources/resource-manager.md).
- The implementation of the default resource loader: see [core/resources/resource-loader.md](/core/resources/resource-loader.md).

## How it works
### Obtaining a Context-Specific Manager
1. Call `Resources.for(gl)`: If `gl` is provided, it sets `Resources.currentGl` to `gl` and retrieves/creates a `ResourceManager` for that context. If `gl` is null/undefined, it uses `Resources.currentGl` to retrieve/create the manager.
2. If the manager does not exist in `Resources.managers`, a new `ResourceManager` is instantiated using `Resources.loader`.

### Resolving a URI
1. Call `Resources.resolveUri(uri)`: First, it checks if the `uri` matches a built-in URL defined in `BuiltinTextureUrls`.
2. If not built-in, it checks if `Resources.uriResolver` is set; if so, it awaits the resolver's transformation of the `uri`.
3. If no resolver is set, the original `uri` is returned.

### Global Resource Cleanup
1. Call `Resources.trim()`: Iterates through all managers in `Resources.managers` and calls `manager.trim()` on each, summing the results to report total freed resources.
2. Call `Resources.clear()`: Iterates through all managers, calling `manager.dispose()` on each, then clears `Resources.managers` and resets `Resources.currentGl`.

## Changing it
### Replacing the global resource loader
1. Implement a custom `ResourceLoader` instance.
2. Call `Resources.setLoader(customLoader)` to apply the new loader globally.
3. Ensure any dependent systems that rely on the old loader are updated to use the new mechanism if necessary.

### Implementing custom URI rewriting
1. Implement a `UriResolver` that accepts a URI and returns a Promise resolving to a new URI.
2. Call `Resources.setUriResolver(resolverInstance)` to activate the custom resolver for all resource loading operations.

## Contracts & pitfalls
- `Resources.for(gl)` relies on `Resources.currentGl` being correctly managed, especially during context switching.
- `Resources.setLoader` requires iterating over all existing managers to apply the new loader configuration.
- `Resources.forgetTexture` iterates over *all* active managers; if a texture is held by multiple contexts, this method will only remove the cache entry from the first manager it finds.
- `Resources.releaseContext(gl)` must be called when a WebGL context is destroyed to prevent memory leaks in `Resources.managers`.

## Configuration
No configuration.
