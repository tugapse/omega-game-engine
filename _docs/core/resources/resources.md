## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| Resources | /core/resources/resources.ts |

This component serves as the central, static entry point for managing all engine resources, particularly those tied to WebGL contexts. Its primary responsibility is to provide context-aware resource management, ensuring that resources (like textures) are correctly scoped to the specific `WebGL2RenderingContext` that created them. It abstracts the loading mechanism, allowing for pluggable loaders and URI resolution strategies.

Architecturally, `Resources` acts as a global service layer within the engine's resource management subsystem. It coordinates between individual `ResourceManager` instances (one per GL context), the `ResourceLoader`, and the `UriResolver`. Developers interact with it to acquire, release, and inspect the state of loaded assets, fitting into the core service layer responsible for asset lifecycle management.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `Resources.for(gl?: WebGL2RenderingContext \| null): ResourceManager` | Static Method | Retrieves or creates the `ResourceManager` associated with a specific `WebGL2RenderingContext` (`gl`), or the most recently used context if `gl` is null. |
| `Resources.setLoader(loader: ResourceLoader \| null): void` | Static Method | Replaces the global resource loading mechanism. Passing `null` restores the default loader. |
| `Resources.setUriResolver(resolver: UriResolver \| null): void` | Static Method | Sets or clears the function responsible for rewriting resource URIs before loading. |
| `Resources.resolveUri(uri: string): Promise<string>` | Static Method | Determines the final URL to fetch for a given URI, checking built-in assets first, then applying the configured `UriResolver`. |
| `Resources.releaseContext(gl: WebGL2RenderingContext): void` | Static Method | Frees all resources managed by a specific `WebGL2RenderingContext` and removes its manager from tracking. |
| `Resources.forgetTexture(texture: Texture): void` | Static Method | Removes a specific `Texture` from the cache of all managers without freeing the underlying resource. |
| `Resources.trim(): number` | Static Method | Iterates over all active resource managers and frees any resources that are no longer held by any active handle across all contexts, returning the count of freed resources. |
| `Resources.stats(): ResourceManagerStats[]` | Static Method | Returns an array containing the current statistics for every active resource manager. |
| `Resources.clear(): void` | Static Method | Disposes of all resources across all contexts and clears the internal tracking of all resource managers. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The system maintains a map of `ResourceManager` instances keyed by their associated `WebGL2RenderingContext`. When `for(gl)` is called, it checks the map; if the manager doesn't exist for that context, it instantiates one, linking it to the current global loader configuration. URI resolution prioritizes built-in assets before consulting the configured `UriResolver`.
- **Side Effects:** Mutates static state (`managers`, `currentGl`, `uriResolver`, `customLoader`). The `ResourceManager` instances themselves perform side effects related to asset loading (network/filesystem interaction via `ResourceLoader`) and GPU resource management (via `dispose()`).
- **Error Handling:** The `resolveUri` method handles the absence of a `UriResolver` by falling back to using the original URI. `releaseContext` gracefully handles cases where no manager exists for the provided context.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Map`, `Promise` (Standard JavaScript/TypeScript constructs).
- **Internal:** [ResourceManager](/core/resources/resource-manager.md), [ResourceManagerStats](/core/resources/resource-manager.md), [DefaultResourceLoader](/core/resources/resource-loader.md), [ResourceLoader](/core/resources/resource-loader.md), [UriResolver](/core/resources/resource-loader.md), [Texture](/../../textures/texture.md).