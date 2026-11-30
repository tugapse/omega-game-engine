## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| AudioCache | [src/audio/audio-cache.ts](/src/audio/audio-cache.ts) |

This component provides a framework-agnostic system for managing and caching audio assets. Its primary responsibility is to handle the loading, decoding, and in-memory storage of short audio files, offering mechanisms for both fast retrieval and controlled resource management via Least Recently Used (LRU) eviction policies. It also manages background streaming for longer audio tracks using native HTML5 audio elements.

This class functions as a core service layer within the audio subsystem. It abstracts the complexities of asynchronous network fetching, Web Audio API decoding (`AudioContext`), and memory management, allowing other parts of the application to interact with audio assets through simple `load` and `get` calls. It is crucial for maintaining low latency in audio playback by keeping frequently accessed assets readily available in RAM.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CacheConfig` | Interface | Defines configuration parameters for the cache, including whether LRU eviction is active and the maximum byte ceiling. |
| `AudioCache` | Class | Manages the lifecycle, caching, and streaming of audio assets. |
| `load(id: string, relativeUrl: string): Promise<AudioBuffer>` | Method | Fetches an asset from a URL, decodes it using the `AudioContext`, applies eviction if necessary, and caches the resulting `AudioBuffer`. |
| `get(id: string): AudioBuffer` | Method | Retrieves a cached `AudioBuffer` by ID, updating its access time if found. Throws an error if the asset is not cached. |
| `register(id: string, buffer: AudioBuffer): void` | Method | Manually adds a pre-loaded `AudioBuffer` to the cache, triggering eviction if the cache limit is exceeded. |
| `has(id: string): boolean` | Method | Checks if an audio asset with the given ID is currently present in the cache. |
| `unload(id: string): void` | Method | Removes a specific asset from the cache, updating the current byte count. |
| `clear(): void` | Method | Empties the entire cache, resetting the byte count and LRU tracking. |
| `setLRU(enabled: boolean): void` | Method | Toggles the LRU eviction policy for the cache. |
| `createStream(id: string, relativeUrl: string, outputNode: AudioNode): HTMLAudioElement` | Method | Sets up and returns an HTML5 `Audio` element configured for streaming playback, connecting it to a specified `AudioNode`. |
| `destroyStream(id: string): void` | Method | Stops and cleans up the resources associated with a previously created streaming audio element. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The cache uses a `Map` for O(1) lookups and an array (`lruQueue`) to maintain access order. When loading or registering, the system checks the current size against `maxCacheBytes`. If the limit is breached and LRU is enabled, the oldest items in the `lruQueue` are iteratively removed until capacity is restored. Accessing an item updates its position to the most recently used end of the queue. Streaming utilizes the Web Audio API's `createMediaElementSource` to pipe the HTML element's output into the processing graph.
- **Side Effects:** Interacts with the network via `fetch()` to download assets. Mutates internal state (cache maps, byte counters, LRU queue). Interacts with the browser's DOM/Web Audio API (`new Audio()`, `audioContext.decodeAudioData`, `source.connect`).
- **Error Handling:** Catches network errors during `fetch` and wraps them into descriptive errors. Throws specific errors if `get()` is called for an unloaded asset or if `load()` fails to fetch or decode.

## 4. Dependencies & Configuration
**Environment & Configuration:**
- No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `fetch`, `AudioContext`, `AudioBuffer`, `HTMLAudioElement`, `AudioNode` (Browser/Web APIs).
- **Internal:** None.