# Audio Component (`src/audio/index.ts`)

This file serves as the primary barrel export for the audio subsystem, aggregating exports from specific audio modules.

## Look here to
- Access the audio caching mechanism.
- Use the core audio processing engine.
- Interact with the sequencer clock timing logic.
- Instantiate or manage voice objects via the factory.
- Utilize audio diagnostics features.

## Not here
- Detailed implementation of the audio engine logic ([engine.ts](/src/audio/engine.md)).
- Specifics of the audio cache implementation ([audio-cache.ts](/src/audio/audio-cache.md)).

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./audio-cache`, `./audio-engine`, `./sequencer-clock`, `./voice-factory`, and `./audio-diagnostics`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
