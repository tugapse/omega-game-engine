# AudioCache (`src/audio/audio-cache.ts`)

This file manages the RAM caching of short audio assets and provides functionality for streaming long-form audio tracks using the Web Audio API.

## Look here to
- How do I load an audio asset from a relative URL and ensure it's cached?
- Where is the logic for evicting old audio buffers when the cache size limit is hit?
- How can I start streaming a long audio track using the Web Audio API output node?
- What happens if I try to access an audio ID that hasn't been loaded?
- How do I programmatically disable or enable the LRU eviction policy?

## Not here
- The definition of `AudioBuffer` or `AudioContext` (these are browser/Web Audio API types).
- The actual fetching mechanism (relies on the global `fetch` API).

## How it works
### Loading an asset via `load`
1. Check if the asset ID exists in `this.cache`. If yes, call `updateAccess(id)` and return the cached buffer.
2. If not cached, use `fetch(relativeUrl)` to get the response.
3. Check if `response.ok` is true; otherwise, throw an error.
4. Convert the response to an `arrayBuffer` and decode it using `this.audioContext.decodeAudioData(arrayBuffer)` to get `audioBuffer`.
5. Estimate the buffer size using `estimateBufferSize(audioBuffer)`.
6. If `this.config.useLRU` is true, call `evictToFit(estimatedBytes)` to make space.
7. Set the buffer in `this.cache`, update `this.currentCacheBytes`, and push the ID to `this.lruQueue`.
8. Return the `audioBuffer`.

### Registering a pre-loaded asset via `register`
1. Estimate the buffer size using `estimateBufferSize(buffer)`.
2. If LRU is enabled, call `evictToFit(bytes)` to ensure capacity.
3. Set the buffer in `this.cache`, update `this.currentCacheBytes`, and push the ID to `this.lruQueue`.

### Streaming a track via `createStream`
1. Check if the stream ID exists in `this.activeStreams`. If yes, return the existing `HTMLAudioElement`.
2. Create a new `HTMLAudioElement`, set its `src` to `relativeUrl`, and configure it for looping and anonymous cross-origin loading.
3. Create a `MediaElementAudioSourceNode` from the audio element using `this.audioContext.createMediaElementSource(audio)`.
4. Connect the source node to the provided `outputNode`.
5. Store the audio element in `this.activeStreams` and return it.

### Unloading an asset via `unload`
1. Retrieve the buffer from `this.cache` using the ID.
2. If found, subtract its estimated size from `this.currentCacheBytes`.
3. Delete the entry from `this.cache` and filter the ID out of `this.lruQueue`.

## Changing it
### Adjusting the default cache size
1. Modify the default value in the `constructor` signature for `CacheConfig` to change the default `maxCacheBytes`.
2. If the change affects external initialization, ensure any calling code respects the new default or passes a custom configuration.

### Changing the LRU eviction logic
1. Modify the `evictToFit` method to change the eviction criteria (e.g., based on time since last access instead of just queue order).
2. If changing the eviction logic, verify that `updateAccess` correctly maintains the necessary tracking data (`lruQueue`).

## Contracts & pitfalls
- The `estimateBufferSize` calculation assumes 32-bit floats (4 bytes per sample) for PCM data; changes to this assumption will break size tracking.
- `load` relies on the global `fetch` API succeeding and returning a valid response. Failure results in an error being thrown.
- `get` will throw an error if the ID is not present in `this.cache`.
- `createStream` requires a valid `AudioNode` to connect the stream to; ensure this node is correctly configured before calling.
- `setLRU(false)` does not automatically clear existing cache entries, only prevents future eviction based on size.

## Configuration
No configuration.
