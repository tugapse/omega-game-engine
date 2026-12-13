# Animation Index (`src/animation/index.ts`)

This file acts as a barrel export, aggregating the public interfaces from the `animation-clip` and `animator` modules within the animation package.

## Look here to
- access the primary animation clip definition
- import the animator class or functions
- find all exported components related to animation logic

## Not here
- detailed implementation of `AnimationClip` logic ([animation/animation-clip.md](/src/animation/animation-clip.md)).
- the runtime execution flow of the animator ([animation/animator.md](/src/animation/animator.md)).

## How it works
Definitions only: no runtime flow. This file exports all symbols found in `./animation-clip` and `./animator`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
