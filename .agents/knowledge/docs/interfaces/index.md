# Core Interfaces (`src/interfaces/index.ts`)

This file acts as a central barrel export, aggregating and exposing core data structures and interfaces used across the Omega Engine.

## Look here to
- find all globally available data structures for the Omega Engine
- see which specific interface modules are part of the engine's core contract
- locate the definition for `MeshData` or `Cubemap` interfaces

## Not here
- implementation details of any specific interface (e.g., how `BlendMode` is used)
- engine startup logic (see [engine.md](/engine.md))

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./blend-mode`, `./class-metadata`, `./cubemap`, `./json-serialized-data`, `./meshData`, `./renderer-behaviour`, and `./scene-behaviour`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
This file dictates the public contract for the engine's data structures; changing an exported interface signature in any included file requires updating all consumers.

## Configuration
No configuration.
