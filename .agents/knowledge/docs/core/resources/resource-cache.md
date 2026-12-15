# ResourceCache (`src/core/resources/resource-cache.ts`)

This file implements `ResourceCache`, a keyed cache that manages the loading and lifecycle of resources using reference counting to ensure resources are loaded only once and disposed when no longer in use.

## Look here to
- How do I acquire a resource while ensuring it's only loaded once across multiple requests?
- Where is the logic to automatically free resources when their reference count drops to zero?
- How can I manually force the cleanup of unused resources in the cache?
- What happens if the underlying `load` function fails during resource acquisition?
- How do I check the current usage statistics (e.g., how many resources are loading)?

## Not here
- The specific implementation of how a resource is loaded: this is provided by the `load` function in `ResourceCacheOptions` (e.g., a texture loader).
- The specific implementation of how a resource is cleaned up: this is provided by the optional `dispose` function in `ResourceCacheOptions`.

## How it works
### Acquiring a Resource
1. The caller invokes `acquire(key)`.
2. The cache checks `this.entries` for `key`. If absent, `startLoad(key)` is called to initiate loading and create a new `Entry`.
3. The entry's reference count (`entry.refs`) is incremented.
4. The system awaits `entry.promise`.
5. Upon successful resolution, `createHandle` wraps the value, returning a `ResourceHandle` which increments the reference count upon acquisition.
6. If the promise rejects, the reference count is decremented, and the error is thrown.

### Resource Disposal (Trimming)
1. The caller invokes `trim()`.
2. The cache iterates over all entries.
3. If an entry is loaded (`entry.loaded`) and its reference count is zero (`entry.refs === 0`), the entry is deleted from `this.entries`, and `disposeValue` is called on its value.

### Resource Clearing
1. The caller invokes `clear()`.
2. All entries are iterated over, and if loaded, `disposeValue` is called on their values.
3. The internal `this.entries` map is completely cleared.

## Changing it
### Changing the resource loading mechanism
1. Modify the `load` function provided in the `ResourceCacheOptions` passed to the constructor.
2. Ensure the returned `Promise<V>` resolves with the correct resource type `V`.
3. If the resource requires specific cleanup, implement the `dispose` function in `ResourceCacheOptions`.

### Modifying cache eviction logic
1. Change the condition inside `trim()`: `if (entry.loaded && entry.refs === 0)` to alter when resources are eligible for freeing.
2. If changing eviction criteria, ensure that the `ResourceHandle.release()` logic still correctly decrements `entry.refs` when used.

## Contracts & pitfalls
- A failed load attempt does not cache the result; the next call to `acquire` for that key will re-attempt the load.
- If `clear()` is called, any handles still held externally will retain their value but will no longer be tracked by the cache's reference count.
- `ResourceHandle.release()` only decrements the count if the handle still points to the original entry in the cache.
- If `disposeValue` throws an error, it is caught and logged via `console.error` within `ResourceCache`, preventing the cache operation from failing.

## Configuration
No configuration.
