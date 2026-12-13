# Core Index (`src/core/index.ts`)

This file acts as a central barrel export, aggregating and exposing core data structures, utilities, and resource management components from the `src/core` directory.

## Look here to
- access the primary entry points for core data types like `Vector`, `Transform`, or `Mesh`.
- find the centralized mechanism for loading assets via `ResourceLoader` or `ResourceManager`.
- locate the implementation details for event handling using `EventEmitter`.
- use the serialization utilities provided by `JsonSerializable`.

## Not here
- specific implementation logic for rendering pipelines (see `render`).
- detailed configuration settings for the resource cache (see `ResourceCache`).
- the definition of specific scene elements like `SceneFog` or `CameraUbo`.

## How it works
Definitions only: no runtime flow. This file aggregates exports from various modules within `src/core` to provide a unified API surface.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
The file relies on the existence and correct export structure of all modules it re-exports. Changes to any underlying module's export signature will break consumers of this index.

## Configuration
No configuration.
