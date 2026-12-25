# ReverbImpulse (`src/audio/impulse.ts`)

This file provides a utility class for generating and caching synthetic impulse responses used by audio convolvers, specifically for simulating reverb effects.

## Look here to
- How to generate a new synthetic room impulse response for a ConvolverNode?
- What controls the duration and decay characteristics of the generated impulse?
- How is the cache for generated impulses managed to prevent excessive memory use?

## Not here
- The definition of `BaseAudioContext` or its methods.
- The specific implementation details of `ConvolverNode`.

## How it works
### Creating a Reverb Impulse
1. `ReverbImpulse.create` is called with `ctx`, `duration`, and `decay`.
2. A unique cache key is constructed using `ctx.sampleRate`, `seconds` (clamped between 0.05 and 10), and `decay`.
3. The system checks the global `made` Map for the key. If found, the cached `AudioBuffer` is returned immediately.
4. If not found, a new `AudioBuffer` is created for stereo output.
5. The buffer data is populated by iterating over both channels, filling samples with random noise scaled by a decay function: `(Math.random() * 2 - 1) * Math.pow(1 - i / length, decay)`.
6. Before storing, if the cache size (`made.size`) exceeds `KEPT` (16), the oldest entry in the cache is deleted.
7. The new buffer is stored in `made` using the generated key, and the buffer is returned.

## Changing it
### Adjusting Impulse Cache Size
1. Modify the constant `KEPT` in `src/audio/impulse.ts` to change the maximum number of impulses stored in the cache.

## Contracts & pitfalls
- The impulse generation relies on the input `ctx` being a valid `BaseAudioContext` instance.
- The generated impulse length is clamped between 0.05 seconds and 10 seconds, regardless of the input `duration`.
- The cache eviction strategy removes the oldest entry when `KEPT` is exceeded.

## Configuration
No configuration.
