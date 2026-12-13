# Shaders Index (`src/shaders/index.ts`)

This file acts as a barrel export, aggregating exports from various specific shader definition files within the shaders directory.

## Look here to
- access the main shader definitions from the index
- import the unlit shader implementation
- import the lit shader implementation
- import the skybox shader definition
- access the shader source definitions

## Not here
- specific logic for shader compilation or rendering pipeline execution
- detailed implementation of `shader` or `lit-shader`

## How it works
Definitions only: no runtime flow. This file exports all public members from `./shader`, `./unlit-shader`, `./lit-shader`, `./skybox-shader`, and `./shader-sources`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
