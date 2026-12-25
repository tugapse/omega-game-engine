# Animation Subsystem Entry Point (`src/animation/index.ts`)

This file acts as the public facade for the entire animation subsystem, re-exporting core components like clips, the animator, controllers, and various track definitions.

## Look here to
- access the main `Animator` logic from the subsystem
- find the definition for `AnimationClip`
- use the `AnimatorController` or `AnimatorStateMachine`
- locate specific track implementations like `AnimationTrack` or `ChannelTracks`

## Not here
- The internal implementation details of `AnimationClip` or `Animator`
- The specific logic within `AnimationSampler`
- How `TrackBinding` resolves data, which is defined in its own module

## How it works
Definitions only: no runtime flow. This file aggregates and exposes all public interfaces for the animation subsystem by re-exporting modules from `./animation-clip`, `./animator`, `./animation-sampler`, `./controller/animator-controller`, `./controller/animator-state-machine`, `./tracks/animation-track`, `./tracks/animation-clip-file`, `./tracks/track-binding`, `./tracks/track-player`, `./tracks/track-sampler`, and `./tracks/channel-tracks`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
