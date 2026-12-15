# AudioCache (`src/audio/audio-cache.ts`)

This file manages the loading, RAM caching, and streaming of audio assets, supporting LRU eviction for cached buffers and HTML5 streaming for long-form tracks.

## Look here to
- change the maximum RAM ceiling for cached PCM buffers (`maxCacheBytes`)
- implement or modify the LRU eviction logic when loading new assets
- add a new method to unload or clear specific audio assets
- find out how to register an already decoded `AudioBuffer` into the cache
- modify the default cache configuration upon instantiation
- understand the flow for streaming audio using `createStream`

## Not here
- The actual fetching of audio files: handled by the global `fetch` API.
- The Web Audio API context itself: provided via the `AudioContext` dependency.
- Stream cleanup logic: handled by `destroyStream` which relies on standard DOM element cleanup.

## How it works
### Loading a cached asset
1. Check `this.cache` for the asset ID.
2. If present, call `updateAccess(id)` and return the cached `AudioBuffer`.
3. If absent, execute `fetch(relativeUrl)` to get the response.
4. Check if `response.ok`; throw if not.
5. Convert response to `arrayBuffer` and decode it using `this.audioContext.decodeAudioData(arrayBuffer)`.
6. Estimate buffer size using `estimateBufferSize(audioBuffer)`.
7. If `this.config.useLRU` is true, call `evictToFit(estimatedBytes)` to make space.
8. Set the buffer in `this.cache`, update `this.currentCacheBytes`, and push ID to `this.lruQueue`.
9. Return the new `AudioBuffer`.

### Registering a pre-decoded asset
1. Estimate buffer size using `estimateBufferSize(buffer)`.
2. If `this.config.useLRU` is true, call `evictToFit(bytes)` to make space.
3. Set the buffer in `this.cache`, update `this.currentCacheBytes`, and push ID to `this.lruQueue`.

### Streaming an audio track
1. Check `this.activeStreams` for the ID.
2. If present, return the existing `HTMLAudioElement`.
3. If absent, create a new `Audio` element, set its `src` and properties (`loop=true`, `crossOrigin='anonymous'`).
4. Create a `MediaElementAudioSourceNode` from the audio element.
5. Connect the source node to the provided `outputNode`.
6. Store the audio element in `this.activeStreams` and return it.

### Evicting to fit
1. Loop while `this.currentCacheBytes + incomingBytes > this.config.maxCacheBytes` AND `this.lruQueue.length > 0`.
2. Shift the oldest ID (`oldestId`) from `this.lruQueue`.
3. Retrieve the buffer for `oldestId` from `this.cache`.
4. If found, subtract its size from `this.currentCacheBytes`, delete it from `this.cache`.

## Changing it
### Adjusting LRU eviction threshold
1. Modify the `maxCacheBytes` value within the default configuration object in the `constructor` of `AudioCache`.
2. If the change is related to runtime configuration, ensure the caller passes a custom `CacheConfig` object to the constructor.

### Changing the buffer size estimation logic
1. Modify the calculation inside the private method `estimateBufferSize(buffer: AudioBuffer)`.
2. Ensure that any consuming code relying on the size calculation (e.g., eviction logic) is aware of the change in the underlying assumption (e.g., changing from 32-bit floats to 16-bit).

## Contracts & pitfalls
- The `AudioCache` assumes that `AudioContext` is available and correctly initialized when instantiated.
- `load` relies on `fetch` succeeding and the audio data being decodable by `audioContext.decodeAudioData`.
- `get` throws an error if the asset ID is not present, requiring callers to handle missing assets.
- `updateAccess` only modifies the LRU queue if `this.config.useLRU` is true.
- `estimateBufferSize` assumes 32-bit float PCM data (multiplied by 4 bytes per sample).

## Configuration
- `useLRU`: Boolean, controls whether the Least Recently Used eviction policy is active. Default: `true`.
- `maxCacheBytes`: Number, the maximum RAM ceiling in bytes for cached PCM buffers. Default: `50 * 1024 * 1024` (50MB).
