# Prefab Index (`src/prefab/index.ts`)

This file acts as a barrel export, aggregating and exposing functionality from several core prefab modules within the omega-engine.

## Look here to
- Access the main prefab functionality exposed by `./prefab`.
- Use the prefab override logic found in `./prefab-overrides`.
- Interact with instantiated prefabs via `./prefab-instances`.
- Implement or check prefab matching logic using `./prefab-id-match`.

## Not here
- The specific implementation details of prefab creation or instance management are in `./prefab`.
- The logic for matching prefab IDs is contained in `./prefab-id-match`.

## How it works
Definitions only: no runtime flow. This file simply re-exports all public symbols from `./prefab`, `./prefab-overrides`, `./prefab-instances`, and `./prefab-id-match`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
