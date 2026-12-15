# Shader Index (`src/shaders/index.ts`)

This file acts as a barrel export, centralizing access to various shader definitions and source files within the engine.

## Look here to
- access the main shader definitions
- import the unlit shader implementation
- find the lit shader definitions
- get the skybox shader source
- import the raw shader source files

## Not here
- runtime shader compilation logic: handled by other modules.
- engine initialization flow: see [engine.md](/engine.md).

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./shader`, `./unlit-shader`, `./lit-shader`, `./skybox-shader`, and `./shader-sources`.

## Changing it
No extension points: change the code directly.
- To expose a new shader type, add `export * from './new-shader'` to this file.

## Contracts & pitfalls
- This file relies on the existence and correct export structure of all referenced files (`./shader`, `./unlit-shader`, etc.).

## Configuration
No configuration.
