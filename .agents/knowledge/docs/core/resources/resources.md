# Resources (`core/resources/resources.ts`)

This file manages the lifecycle, loading, and caching of engine resources across multiple WebGL contexts, providing a global interface for resource acquisition and disposal.

## Look here to
- How to get the resource manager for a specific WebGL context (`Resources.for(gl)`).
- How to globally change the file loading mechanism used by all resource managers (`Resources.setLoader`).
- Where to find the final URL for a given resource URI, considering built-in assets or custom resolvers (`Resources.resolveUri`).
- How to force a reload of a specific cubemap asset across all active contexts (`Resources.reloadCubemap`).
- How to explicitly remove a texture from a manager's cache without freeing the underlying asset (`Resources.forgetTexture`).
- How to completely clean up all managed resources for a specific context (`Resources.releaseContext`).

## Not here
- The definition of a single resource manager instance: handled by the `ResourceManager` class in `./resource-manager`.
- The specific implementation of loading logic: handled by `DefaultResourceLoader` and `ResourceLoader` in `./resource-loader`.
- The definition of a `Texture` object: found in [textures/texture.md](/textures/texture.md).
- The logic for tracking cubemap version changes: found in [textures/cubemap-versions.md](/textures/cubemap-versions.md).

## How it works
### Acquiring a Context-Specific Manager
1. Call `Resources.for(gl)`: Determines the context key (`gl` if provided, otherwise `Resources.currentGl`).
2. Checks `Resources.managers` map for an existing `ResourceManager` associated with the key.
3. If not found, a new `ResourceManager` is instantiated using the determined context and the active loader (`Resources.loader`).
4. The manager is stored in `Resources.managers` and returned.

### Resolving a Resource URI
1. Call `Resources.resolveUri(uri)`: Checks `BuiltinTextureUrls.of(uri)` to see if the URI is a known built-in asset.
2. If built-in, the built-in URL is returned immediately.
3. If not built-in, it checks if `Resources.uriResolver` is set.
4. If a resolver exists, `Resources.uriResolver(uri)` is awaited to get the final URL.
5. Otherwise, the original `uri` is returned.

### Context Cleanup
1. Call `Resources.releaseContext(gl)`: Retrieves the manager for `gl` from `Resources.managers`.
2. Calls `manager.dispose()` on the retrieved manager.
3. Deletes the entry for `gl` from `Resources.managers`.
4. If `gl` was the `Resources.currentGl`, it is reset to `null`.

### Global Resource Trimming
1. Call `Resources.trim()`: Initializes `freed` to 0.
2. Iterates over all managers in `Resources.managers.values()`.
3. Calls `manager.trim()` for each manager and accumulates the result in `freed`.
4. Returns the total `freed` count.

## Changing it
### Modifying the Default Resource Loader Behavior
1. To change how URIs are fetched, implement a new class conforming to `ResourceLoader`.
2. Instantiate this new loader and pass it to `Resources.setLoader(newLoader)`.
3. If you need to revert to the engine's default loading mechanism, call `Resources.setLoader(null)`.

### Implementing Custom URI Rewriting
1. Implement a class conforming to `UriResolver`.
2. Use `Resources.setUriResolver(newResolver)` to inject the custom logic.
3. To disable custom URI rewriting and use the default path resolution, call `Resources.setUriResolver(null)`.

## Contracts & pitfalls
- `Resources.for(gl)` relies on `Resources.currentGl` being correctly set or maintained if `gl` is omitted.
- `Resources.setLoader` requires iterating over all existing managers to apply the new loader via `manager.setLoader(Resources.loader)`.
- `Resources.forgetTexture` iterates over *all* active managers; if a texture is held in one context, it must be released or forgotten in that context for the cache entry to be removed.
- `Resources.reloadCubemap` triggers a load attempt on *all* managers for the given URI, which might cause redundant loading if multiple contexts are active.

## Configuration
No configuration.
