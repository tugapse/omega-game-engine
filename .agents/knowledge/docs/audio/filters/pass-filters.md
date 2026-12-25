# PassFilter Components (`src/audio/filters/pass-filters.ts`)

This file defines abstract and concrete implementations of audio filters that allow sound to pass through a specific frequency range, such as low-pass, high-pass, and band-pass filtering.

## Look here to
- implement a new type of frequency-based audio filtering (e.g., shelving filter)
- modify the default frequency or resonance behavior of existing pass filters
- change how the Q factor or bandwidth is calculated for `BandPassFilter`
- understand the base structure for all frequency-shaping audio filters

## Not here
- The definition of `AudioFilter` or `AudioFilterNodes` (see `./audio-filter`).
- The specific implementation of `glide` used within `PassFilter`.

## How it works
### Instantiating a Filter
1. An instance of a concrete filter (`LowPassFilter`, `HighPassFilter`, or `BandPassFilter`) is created using its static `instanciate` method.
2. The `build(ctx: BaseAudioContext)` method is called on the instance to create the necessary audio nodes, setting the `node.type` based on the filter's `passType`.
3. The `apply(nodes: AudioFilterNodes)` method is called to configure the filter's parameters (frequency, Q, width) using `applyPass`.

### Configuring Pass Filter Parameters
1. `applyPass` is called on the filter instance, taking the nodes and the desired Q factor.
2. `this.glide` is called to set the frequency, using `PassFilter.audible()` to clamp the input frequency between 10Hz and 20000Hz.
3. `this.glide` is called again to set the Q factor using the provided `q`.

## Changing it
### Adding a new filter type (e.g., ShelvingFilter)
1. Create a new class extending `PassFilter`.
2. Implement `protected get passType(): BiquadFilterType` to return the appropriate type.
3. Implement `apply(nodes: AudioFilterNodes)` to set specific parameters for the new filter type.
4. Update any consuming code that relies on the `instanciate` pattern to use the new filter.

## Contracts & pitfalls
- The `PassFilter` abstract class requires concrete subclasses to define `passType` and implement `apply`.
- `BandPassFilter` calculates its Q factor based on `this.width` using `Math.pow(2, Math.min(8, Math.max(0.05, this.width)))`, so changing `width` affects the Q factor non-linearly.
- The frequency passed to `this.glide` is strictly clamped by `PassFilter.audible()` to be between 10Hz and 20000Hz.

## Configuration
No configuration.
