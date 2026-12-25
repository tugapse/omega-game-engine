# Shaders Index (`src/shaders/index.ts`)

This file acts as a central barrel export, aggregating and providing unified access to various shader definitions and source files within the engine.

## Look here to
- Access the main shader definitions exported from `./shader`.
- Import the specific unlit shader implementation from `./unlit-shader`.
- Find the sprite-specific shader logic via `./sprite-shader`.
- Locate the standard lit shader implementation through `./lit-shader`.
- Retrieve the skybox shader definitions from `./skybox-shader`.
- Get access to raw shader source code definitions via `./shader-sources`.

## Not here
- The implementation details of the core shader logic (see [shaders/shader.md](/src/shaders/shader.md)).
- The overall engine initialization flow (see [engine.md](/src/engine.ts.md)).
- The primary entry point for the application (see [index.md](/src/index.ts.md)).

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./shader`, `./unlit-shader`, `./sprite-shader`, `./lit-shader`, `./skybox-shader`, and `./shader-sources` to make them available under the `shaders/index.ts` namespace.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
