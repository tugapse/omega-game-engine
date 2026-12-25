# Audio Module Entry Point (`src/audio/index.ts`)

This file aggregates and re-exports all core components for audio processing, caching, sequencing, and spatialization from the various submodules within the audio system.

## Look here to
- access the primary `AudioVoice` class definition
- use the `VoiceSource` type definition
- import the `AudioEngine` functionality
- utilize the `AudioCache` functionality
- find components related to audio sequencing or timing
- access spatial audio processing logic

## Not here
- Detailed implementation logic for `AudioEngine` is in [engine.ts](/engine.md).
- Specific audio clip definitions are found in [clip-library](/src/audio/clip-library.md).

## How it works
### Re-exporting Audio Components
1. The module acts as a central aggregation point, exporting everything from `./audio-cache`, `./audio-engine`, `./sequencer-clock`, `./voice-factory`, `./audio-diagnostics`, `./spatial`, `./clip-library`, `./emission`, `./filters`, `./sound`, `./scene-audio`, `./audio-emitter-behaviour`, and `./audio-listener-behaviour`.
2. It specifically exports `AudioVoice` from `./voice` and `VoiceSource` type from `./voice`.

## Changing it
### Adding a new audio subsystem component
1. Create the new submodule file (e.g., `./new-feature`).
2. Add `export * from './new-feature';` to `src/audio/index.ts`.
3. If a specific class/type needs direct export, add `export { NewClass } from './new-feature';` or `export type { NewType } from './new-feature';`.

## Contracts & pitfalls
- This file is purely an aggregation layer; it imposes no runtime logic or flow control itself.
- Changes to any re-exported module's API will immediately affect all consumers of `src/audio/index.ts`.

## Configuration
No configuration.
