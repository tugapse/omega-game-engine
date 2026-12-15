# Audio Module Entry Point (`src/audio/index.ts`)

This file acts as the central aggregation point for the audio module, re-exporting core functionalities like caching, the processing engine, sequencing logic, voice creation, and diagnostics.

## Look here to
- access the primary audio processing engine components
- use the audio caching mechanism
- integrate audio sequencing logic
- find the factory responsible for creating audio voices
- utilize audio diagnostics tools

## Not here
- detailed implementation of the audio processing engine ([engine.ts](/src/audio/audio-engine.md)).
- specific logic for audio caching ([audio-cache](/src/audio/audio-cache.md)).
- the specific timing mechanism of the sequencer ([sequencer-clock](/src/audio/sequencer-clock.md)).

## How it works
Definitions only: no runtime flow. This file simply aggregates and exposes the public interfaces from its submodules.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
