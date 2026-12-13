# Managers Index (`src/managers/index.ts`)

This file serves as a barrel export, aggregating and exposing the core manager modules for the system.

## Look here to
- Access the `EngineEventManager` functionality.
- Use the `DependencyManager` to handle component dependencies.
- Interact with the `InputManager` for system inputs.
- Utilize the `SceneManager` to manage scene state.

## Not here
- Detailed logic for event handling: found in [managers/engine-event-manager.md](/src/managers/engine-event-manager.md).
- Dependency resolution algorithms: found in [managers/dependency-manager.md](/src/managers/dependency-manager.md).
- Specific input parsing rules: found in [managers/input-manager.md](/src/managers/input-manager.md).
- Scene lifecycle methods: found in [managers/scene-manager.md](/src/managers/scene-manager.md).

## How it works
Definitions only: no runtime flow. This file exports all public members from `engine-event-manager`, `dependency-manager`, `input-manager`, and `scene-manager`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
