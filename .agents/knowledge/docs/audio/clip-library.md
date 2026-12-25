# ClipLibrary (`src/audio/clip-library.ts`)

This file manages the loading, decoding, and in-memory caching of audio clips, implementing a memory-aware eviction policy for loaded sounds.

## Look here to
- How to configure the custom file loading or audio decoding mechanisms for `ClipLibrary`?
- What triggers the eviction of older, unused audio clips when `maxBytes` is exceeded?
- Where is the logic to ensure a clip is only decoded once, even if requested multiple times?
- How to force the library to forget all currently loaded clips, potentially invalidating ongoing loads?

## Not here
- The specific implementation of resource loading is handled by `Resources` ([core/resources/resources.md]).
- The underlying audio decoding mechanism relies on browser APIs, specifically `OfflineAudioContext` used in `ClipLibrary.decode`.
- The overall application state or engine context is managed elsewhere (e.g., `engine.md`).

## How it works
### Loading a clip via `get(uri)`
1. `get(uri)` checks `this.clips` for an already decoded clip; if found, it updates the clip's usage order via `peek(uri)` and returns it immediately.
2. If not in `this.clips`, it checks `this.failed` to see if the URI has previously failed loading; if so, it returns `null`.
3. If not loaded or failed, it checks `this.loading` for a pending promise; if one exists, it returns that pending promise.
4. If no pending promise exists, it calls `this.read(uri, this.generation)` to initiate loading and stores the resulting promise in `this.loading`.
5. `this.read(uri, generation)` calls `this.load(uri)` to get `ArrayBuffer` bytes using the configured loader (defaulting to `Resources.for().loadBinary(uri)`).
6. It then calls `this.decode(bytes.slice(0))` to get the `AudioBuffer`.
7. If decoding succeeds, it calls `this.keep(uri, clip)` to add it to the cache and manage memory.
8. If the `generation` check in `read` fails (meaning `clear()` was called during the load), it returns the clip without updating the cache.
9. If decoding fails, it logs a warning and adds the URI to `this.failed`.

### Memory Management via `keep(uri, clip)`
1. `this.clips` is updated with the new clip, and `this.bytes` is increased by the clip's size calculated via `ClipLibrary.sizeOf`.
2. The code iterates over existing clips, deleting the oldest ones (those not equal to `uri`) until `this.bytes` is less than or equal to `this.maxBytes` or only the current clip remains.

## Changing it
### Changing the default resource loader
1. Modify the `ClipLibraryOptions` passed to the constructor.
2. Provide a custom function for the `load` property in `ClipLibraryOptions`.
3. Ensure the custom function adheres to the signature: `(uri: string) => Promise<ArrayBuffer>`.

### Changing the default audio decoder
1. Modify the `ClipLibraryOptions` passed to the constructor.
2. Provide a custom function for the `decode` property in `ClipLibraryOptions`.
3. Ensure the custom function adheres to the signature: `(bytes: ArrayBuffer) => Promise<AudioBuffer>`.

## Contracts & pitfalls
- The `peek(uri)` method modifies the usage order by moving the accessed clip to the "most recently used" position (last in the map).
- The memory eviction logic in `keep` relies on `ClipLibrary.sizeOf` accurately reflecting the memory footprint of the `AudioBuffer`.
- The `get` method returns a promise that resolves to `null` if the clip failed to load previously or if the load failed during the current attempt.
- Calling `clear()` increments `generation`, which causes any currently loading clips to be discarded upon completion, preventing them from being added to the cache.

## Configuration
No configuration.
