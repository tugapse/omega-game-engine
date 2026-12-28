# ResourceCache (`src/core/resources/resource-cache.ts`)

This file implements `ResourceCache`, a keyed cache that manages the loading and lifecycle of resources using reference counting to ensure resources are only loaded once and disposed of when no handles reference them.

## Look here to
- How do I initiate loading for a resource key and get a reference handle?
- Where is the logic to automatically free resources when their reference count hits zero?
- How can I force the cache to release all resources, even if they are currently referenced?
- What is the difference between `trim()` and `clear()` regarding resource disposal?
- How can I check the current usage statistics of the `ResourceCache`?

## Not here
- The specific asynchronous loading implementation: defined by the `load` function provided in `ResourceCacheOptions` (e.g., in a dedicated loader module).
- The definition of `LoadingWork` tracking: handled by `LoadingWork.track` from `../loading/loading-work`.

## How it works
### Acquiring a Resource Handle
1. Check `this.entries` for the `key`.
2. If no entry exists, call `this.startLoad(key)` to create a new entry and initiate the asynchronous load via `this.options.load(key)`.
3. Increment the entry's reference count (`entry.refs++`).
4. Await the promise from the entry.
5. If successful, create and return a `ResourceHandle` via `this.createHandle(key, entry, value)`.
6. If the load fails, decrement the reference count and re-throw the error.

### Resource Cleanup Flow
1. `trim()` iterates over all entries.
2. For an entry, it checks if `entry.loaded` is true AND `entry.refs === 0`.
3. If both conditions are met, the entry is deleted from `this.entries`, and `this.disposeValue(entry.value)` is called.
4. `clear()` iterates over all current entries, calls `this.disposeValue` on their values, and then clears the `this.entries` map.

### Loading Initiation Flow
1. `startLoad(key)` creates a new `Entry` with `refs: 0` and `loaded: false`.
2. It wraps `this.options.load(key)` using `LoadingWork.track()`.
3. Upon successful load, the entry's `value` and `loaded` flag are set, provided the entry still exists in the map (to handle race conditions).
4. Upon failure, the entry is deleted from `this.entries`.

## Changing it
### Modifying Resource Loading Behavior
1. Update the `load` function provided in `ResourceCacheOptions<V>` to implement the desired asynchronous loading logic.
2. If the loading process requires specific cleanup upon failure, ensure the error handler inside `startLoad` correctly manages the entry state.

### Changing Disposal Logic
1. Modify the `dispose` function provided in `ResourceCacheOptions<V>` to implement custom cleanup logic for the resource type `V`.
2. If disposal needs to be conditional (e.g., only dispose if the resource is not actively used), modify the logic within `trim()` to check reference counts before calling `this.disposeValue`.

## Contracts & pitfalls
- A failed load in `acquire` does not cache the failure; the next request will attempt to load again.
- `ResourceHandle.release()` only decrements the reference count if the handle still points to the original entry in the cache.
- `trim()` only disposes resources where `refs === 0`; actively referenced resources remain cached.
- `clear()` disposes all resources immediately, regardless of their current reference count, but external handles will retain the value.
- If `dispose` throws an error, it is logged via `console.error` but does not halt cache operations.

## Configuration
No configuration.
