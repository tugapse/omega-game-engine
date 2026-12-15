# Render Pass Index (`core/render/pass/index.ts`)

This file aggregates and exports specific rendering pass implementations, such as the shadow atlas and geometry passes, serving as the entry point for rendering pipeline components.

## Look here to
- find all available rendering passes to use in the pipeline
- import the shadow atlas pass implementation
- import the geometry pass implementation

## Not here
- The specific logic of the shadow atlas pass ([core/render/pass/shadow-atlas-pass.md]).
- The specific logic of the geometry pass ([core/render/pass/geometry.md]).

## How it works
Definitions only: no runtime flow. This file acts as an aggregation point, exporting all contents from `./shadow-atlas-pass` and `./geometry`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
