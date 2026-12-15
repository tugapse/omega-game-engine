# Resources (`src/core/resources/resources.ts`)

This file manages the lifecycle and access points for all engine resources, specifically handling context-specific resource managers for WebGL contexts.

## Look here to
- How do I get the resource manager for a specific WebGL context?
- Where do I set a custom `ResourceLoader` for all resource managers?
- How can I force the engine to clean up all resources for a specific WebGL context?
- What is the flow for resolving a URI before loading a resource?
- How do I check the current usage statistics across all active resource managers?

## Not here
- The definition of a `Texture` object: see [textures/texture.md](/textures/texture.md).
- The implementation details of `ResourceManager`: see ./resource-manager.md.
- The implementation of `ResourceLoader` or `UriResolver`: see ./resource-loader.md.

## How it works
### Getting a Resource Manager
1. Call `Resources.for(gl)`: If `gl` is provided, it sets `Resources.currentGl` to `gl` and retrieves/creates a `ResourceManager` keyed by `gl`. If `gl` is null/undefined, it uses `Resources.currentGl` to retrieve/create the manager.
2. If the manager does not exist for the key, a new `ResourceManager` is instantiated using `Resources.loader`.

### Resolving a URI
1. Call `Resources.resolveUri(uri)`: First, check if `builtinTextureUrl(uri)` returns a built-in URL; if so, return it immediately.
2. If no built-in URL is found, check if `Resources.uriResolver` is set; if so, await `Resources.uriResolver(uri)`.
3. If no custom resolver is set, the original `uri` is returned.

### Context Cleanup
1. Call `Resources.releaseContext(gl)`: Retrieves the manager for `gl`, calls `manager.dispose()`, deletes the manager from `Resources.managers`, and resets `Resources.currentGl` if it matched `gl`.

### Global Cleanup
1. Call `Resources.clear()`: Iterates over all managers, calls `manager.dispose()` on each, clears `Resources.managers`, and sets `Resources.currentGl` to null.

## Changing it
### Injecting a Custom ResourceLoader
1. Implement the desired `ResourceLoader` logic.
2. Call `Resources.setLoader(newLoader)` to replace the engine's default loader.
3. This change automatically propagates to all existing managers via `manager.setLoader(Resources.loader)`.

### Modifying URI Pre-processing
1. Implement a custom `UriResolver` logic.
2. Call `Resources.setUriResolver(newResolver)` to enable custom URI rewriting.
3. Setting it to `null` disables custom resolution, reverting to built-in checks or original URI.

## Contracts & pitfalls
- `Resources.for(gl)` relies on `Resources.currentGl` being correctly set or managed for context-specific resource retrieval.
- `Resources.setLoader` requires iterating over all existing managers to apply the new loader; if managers are added concurrently, this might be inconsistent.
- `Resources.forgetTexture(texture)` iterates over *all* active managers; if a texture URI is not found in any manager's cache, the function silently exits.
- `Resources.trim()` relies on each `ResourceManager` correctly implementing `trim()` to report freed resources.

## Configuration
No configuration.
