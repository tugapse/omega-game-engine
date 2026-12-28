# Loading Manager Index (`src/managers/loading/index.ts`)

This file acts as an export barrel, making the functionality from `./scene-readiness` available under the `managers/loading` namespace.

## Look here to
- Access the scene readiness checking logic from the loading manager.
- Import all components related to scene loading and readiness checks.

## Not here
- The specific implementation details of scene readiness checks (see [managers/loading/scene-readiness.md](/src/managers/loading/scene-readiness.md)).

## How it works
### Exporting Scene Readiness
1. The file exports all contents from `./scene-readiness` directly.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
