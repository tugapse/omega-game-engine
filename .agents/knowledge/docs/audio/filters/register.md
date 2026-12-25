# AudioFilterRegistry (`src/audio/filters/register.ts`)

This file is responsible for registering all available audio filter types with the engine's object instanciator, making them accessible by name to scenes and the editor.

## Look here to
- How do I add a new audio filter type to the system?
- Where are the concrete implementations for LowPassFilter, EchoFilter, etc., registered?
- How can I modify the description or type associated with an existing filter name?
- What is the entry point for making all filters known to the engine?

## Not here
- The specific implementation logic of any individual filter (e.g., how `DistortionFilter` processes audio).
- The definition of `AudioFilter` itself, which is imported from `./audio-filter`.
- The core mechanism of dependency injection, which is handled by `ObjectInstanciator` ([core/object-instanciator.md](/core/object-instanciator.md)).

## How it works
### Registering all filters
1. `AudioFilterRegistry.registerAll()` is called to initiate the registration process.
2. A local helper function `add` is defined, which wraps `ObjectInstanciator.addDependency` to standardize the registration call.
3. `add` is called sequentially for each filter type (`LowPassFilter`, `HighPassFilter`, `BandPassFilter`, `EchoFilter`, `ReverbFilter`, `DistortionFilter`), providing the filter's instantiation function, a descriptive name, and a description.

## Changing it
### Adding a new audio filter
1. Create the new filter class and ensure it implements `AudioFilter`.
2. Import the new filter class into `src/audio/filters/register.ts`.
3. Call the `add` helper function inside `AudioFilterRegistry.registerAll()` with the new filter's name, its instantiation method, and a description.

## Contracts & pitfalls
- The `add` helper relies on `ObjectInstanciator.addDependency` correctly mapping the provided `ClassType.AudioFilter` to the correct path ('Audio/Filters').
- The string names used (e.g., 'LowPassFilter') must exactly match how scenes reference the filter.

## Configuration
No configuration.
