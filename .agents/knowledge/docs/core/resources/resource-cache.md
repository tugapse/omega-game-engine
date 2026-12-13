# ResourceCache (`core/resources/resource-cache.ts`)

This file implements a keyed cache for managing loaded resources, utilizing reference counting to track usage and automatically disposing of unused resources.

## Look here to
- How to implement the loading logic for a new resource key?
- Where to find the current count of loaded, loading, and referenced resources?
- How to force the disposal of resources that are no longer referenced?
- What is the difference between `trim()` and `clear()` regarding resource disposal?
- How to retrieve a resource value without incrementing its reference count?

## Not here
- The definition of the resource loading function itself: provided via `ResourceCacheOptions<V>`.
- The specific mechanism for resource disposal: provided via `ResourceCacheOptions<V>`.

## How it works
### Acquiring a Resource
1. Check `this.entries` for `key`.
2. If not found, call `this.startLoad(key)` to initiate loading and store the resulting `Entry<V>`.
3. Increment the entry's reference count (`entry.refs++`).
4. Await `entry.promise`.
5. If successful, create and return a `ResourceHandle<V>` using `this.createHandle`.
6. If the load fails, decrement `entry.refs--` and re-throw the error.

### Trimming Unused Resources
1. Iterate over all entries in `this.entries`.
2. For each entry, check if it is loaded (`entry.loaded`) AND if its reference count is zero (`entry.refs === 0`).
3. If both conditions are met, delete the entry from `this.entries` and call `this.disposeValue(entry.value as V)`.
4. Return the count of freed entries.

### Clearing All Resources
1. Copy all current entries from `this.entries`.
2. Clear `this.entries`.
3. Iterate over the copied entries; if an entry is loaded, call `this.disposeValue(entry.value as V)`.

## Changing it
### Modifying Resource Loading Behavior
1. Update the `load` function provided in `ResourceCacheOptions<V>` to handle the desired resource fetching logic.
2. If the loading logic needs to interact with other components, ensure those components are accessible via the `ResourceCacheOptions<V>` structure.

### Changing Disposal Logic
1. Update the `dispose` function provided in `ResourceCacheOptions<V>` to implement the specific cleanup required for the resource type `V`.
2. If disposal fails, the current implementation logs an error via `console.error('[ResourceCache] dispose failed', error)` and continues.

## Contracts & pitfalls
- A failed load attempt does not cache the result; the next request for that key will attempt to load it again.
- If `acquire` is called for a key while it is loading, it shares the existing loading promise.
- `ResourceHandle<V>.release()` must be called when the resource is no longer needed; calling it multiple times has no further effect.
- `trim()` only disposes entries where `refs === 0`; entries held by active handles remain cached.
- `clear()` disposes all loaded entries regardless of their reference count.
- If `this.options.load(key)` resolves, but the cache entry was deleted by another concurrent operation before the promise resolves, the resolved value is disposed immediately via `this.disposeValue(value)`.

## Configuration
No configuration.
