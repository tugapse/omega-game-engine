# Emission (`src/audio/emission.ts`)

This file defines the configuration structures for how sound is emitted, including settings for spatialization, volume, pitch, and filtering.

## Look here to
- What are the default settings for an `Emission`?
- How do I specify volume and pitch overrides for a single sound playback?
- Where is the `AudioBus` type defined?
- How is the `EmissionSettings` interface structured?

## Not here
- The core audio engine implementation: referenced via `AudioBus` from `./audio-engine`.
- The definition of audio filters: referenced via `AudioFilter` from `./filters`.
- The specific spatialization parameters: referenced via `SpatialSettings` from `./spatial`.

## How it works
### Defining Default Emitter Settings
1. Call `Emission.defaults()` to retrieve a complete set of `EmissionSettings` using predefined values (e.g., `volume: 1`, `bus: 'sfx'`).

### Defining Playback Overrides
1. Use `PlayOptions` to specify optional overrides for a single sound instance, such as overriding the emitter's volume or setting an `onEnded` callback.
2. Use `LooseSoundOptions` when playing a sound without an associated emitter, combining partial `EmissionSettings` with `onEnded`.

## Changing it
### Adjusting Default Emitter Behavior
1. Modify the `Emission.defaults()` static method to change the baseline values for `volume`, `pitch`, `loop`, or `bus`.
2. Ensure any consuming code that relies on these defaults is updated if the change affects expected behavior.

### Adding a New Playback Option
1. Extend the `PlayOptions` interface to include the new optional parameter.
2. Update any calling code that utilizes `PlayOptions` to handle the new parameter.

## Contracts & pitfalls
- `EmissionSettings` inherits from `SpatialSettings`, meaning all spatial properties must be respected.
- The `bus` property must correspond to a valid `AudioBus` defined elsewhere.
- `volume` and `reverb` values are constrained (e.g., `volume` is 0 to 2).
- `PlayOptions` overrides are multiplicative or absolute based on the property (e.g., `volume` multiplies the emitter's volume).

## Configuration
No configuration.
