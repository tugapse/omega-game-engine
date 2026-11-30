## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| ResourceCache | [core/resources/resource-cache.ts](/core/resources/resource-cache.ts) |

This component implements a keyed cache for managing loaded resources, incorporating reference counting to control resource lifecycle. Its primary responsibility is to ensure that a resource is loaded only once per key, even if multiple parts of the application request it concurrently. It manages the state of loading, usage, and availability of cached assets.

The `ResourceCache` acts as a core service layer within the application's resource management architecture. It abstracts the loading and disposal logic, allowing consumers to interact with resources via `ResourceHandle`s. This service relies on the configuration provided via `ResourceCacheOptions` to handle the asynchronous loading and eventual disposal of the underlying resource values.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ResourceHandle<V>` | Interface | A reference to a cached resource. Must call `release()` when finished to decrement the reference count. |
| `ResourceCacheOptions<V>` | Interface | Defines the contract for loading (`load`) and optionally disposing (`dispose`) resources. |
| `ResourceCacheStats` | Interface | A structure detailing the current state of the cache, including counts for entries, loading tasks, and references. |
| `ResourceCache<V>` | Class | The main cache implementation. Provides methods to acquire, peek, remove, and manage the cache state. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The cache uses an internal `Map` to store `Entry` objects, which track the reference count (`refs`), the loading `Promise`, and the loaded `value`. When `acquire` is called, it checks for an existing entry; if absent, it initiates a load via `startLoad`. If the load succeeds, the reference count is incremented, and a handle is returned. `trim()` iterates over entries, disposing of those with zero references and loaded state.
- **Side Effects:** The component interacts with external state via the `ResourceCacheOptions`. Specifically, it calls `options.load(key)` (which may involve I/O or network calls) and calls `options.dispose(value)` when resources are trimmed or cleared. It also uses `console.error` during disposal failures.
- **Error Handling:** If `options.load(key)` rejects, the entry's reference count is decremented, and the error is re-thrown. In `startLoad`, if the cache is cleared while a resource is loading, the loading promise resolves but the value is disposed of to prevent leakage.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Promise`, `Map` (Standard JavaScript/TypeScript features).
- **Internal:** None.