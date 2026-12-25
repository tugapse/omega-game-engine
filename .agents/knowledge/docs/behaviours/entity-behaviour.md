# EntityBehaviour (`src/behaviours/entity-behaviour.ts`)

This file defines the base class for all components that dictate the behavior of an entity within the scene, managing its lifecycle, state, and serialization.

## Look here to
- How to implement the lifecycle methods (`onStart`, `onReady`, `onStop`) for a custom entity behavior.
- Where to hook into the entity's update loop, both during game runtime and in the editor.
- How to register cleanup functions that run when the behavior is stopped or destroyed.
- What properties must be overridden or managed when serializing/deserializing the behavior state.

## Not here
- The definition of the parent entity itself: see [entities/entity.ts](/entities/entity.md).
- The structure of the data used for serialization: see [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).
- The implementation details of the `Transform` component: see [core/transform.ts](/core/transform.ts).
- The overall engine execution flow: see [engine.ts](/engine.md).

## How it works
### Entity Lifecycle Flow
1. The behavior is instantiated, setting its UUID and initializing internal state.
2. `initialize()` is called once when the behavior is first attached to an entity.
3. The behavior can be started via `startPlay()`, which sets `_playPhase` to 'started' and calls `onStart()`.
4. If the scene progresses, `readyPlay()` is called, setting `_playPhase` to 'ready' and calling `onReady()`.
5. During runtime, `update(elapsed)` is called every frame if `active` is true.
6. If the entity leaves the scene or the behavior is removed, `stopPlay()` is called, setting `_playPhase` to 'idle', executing `onStop()`, and running all registered cleanups via `_cleanups`.
7. `destroy()` is called when the behavior is removed from the entity.

### Editor Update Flow
1. If `updatesOutsideGame` is true (default), `update(0)` runs when the entity is initialized, even in the editor.
2. If the engine is in editor mode, `updateEditor(elapsed)` is called every frame.

## Changing it
### Implementing a new behavior script
1. Extend `EntityBehaviour` to create a new custom behavior class.
2. Override `onStart()` to execute setup logic that requires the scene to be running.
3. Override `update(elapsed)` to contain the per-frame logic for the behavior.
4. Override `onStop()` to execute necessary teardown logic before cleanup runs.

### Customizing serialization for a behavior
1. Override `toJsonObject()` to include custom state data specific to the behavior.
2. Override `fromJson(jsonObject)` to correctly restore the custom state data upon loading.

## Contracts & pitfalls
- The `parent` property must be set by the system before `onStart()` or `update()` is called; accessing it before it is set may result in null access.
- `_cleanups` must be managed via `own()`; failing to call the cleanup function in `stopPlay()` will result in resource leaks.
- `onStop()` is guaranteed to run before the cleanup functions in `stopPlay()`.
- `updatesInEditor` defaults to false, meaning custom logic in `update()` will not run during editor preview unless explicitly set to true.

## Configuration
No configuration.
