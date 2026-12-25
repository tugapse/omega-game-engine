# Audio Filters Index (`src/audio/filters/index.ts`)

This file serves as a barrel export, aggregating all specific audio filter implementations and related components for the audio processing pipeline.

## Look here to
- Access the main audio filter implementation (`audio-filter`).
- Use the predefined filter configurations (`filter-presets`).
- Implement or modify the sequential application of multiple filters (`filter-chain`).
- Utilize specific effects like echo, reverb, or distortion.

## Not here
- The specific logic for applying an echo effect is in (`./echo-filter`).
- The definition of a specific filter preset is in (`./filter-presets`).
- The core logic for a single filter instance is in (`./audio-filter`).

## How it works
Definitions only: no runtime flow. This file exports all named entities from its constituent modules (`./audio-filter`, `./pass-filters`, `./echo-filter`, `./reverb-filter`, `./distortion-filter`, `./filter-chain`, `./filter-presets`).

## Changing it
### Adding a new filter type
1. Create the new filter implementation file (e.g., `new-filter.ts`).
2. Export the new filter from `new-filter.ts`.
3. Add `export * from './new-filter';` to `src/audio/filters/index.ts`.

### Exposing a new preset collection
1. Create the preset file (e.g., `new-presets.ts`).
2. Export the new presets from `new-presets.ts`.
3. Add `export * from './new-presets';` to `src/audio/filters/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
