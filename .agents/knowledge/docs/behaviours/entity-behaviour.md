# EntityBehaviour (`src/behaviours/entity-behaviour.ts`)

This file defines the base class for all components that dictate the behavior of an entity within the scene, providing lifecycle hooks and serialization capabilities.

## Look here to
- How do I implement a custom behavior script for an entity?
- Where do I hook into the entity's lifecycle (start, update, stop)?
- How can I ensure my behavior state is saved and loaded correctly?
- What is the difference between `update`, `updateEditor`, and `prepareToShow`?

## Not here
- The specific structure of the entity itself: defined in [entities/entity.ts](/entities/entity.md).
- The mechanics of JSON serialization: handled by [core/json-serializable.ts](/core/json-serializable.md).
- Accessing entity position/rotation: provided via the `transform` getter referencing [core/transform.ts](/core/transform.md).

## How it works
### Entity Initialization and Setup
1. An instance of `EntityBehaviour` is created, generating a unique `uuid` and registering internal state keys for serialization exclusion.
2. The `initialize()` method is called once when the behavior is first attached to an entity.
3. The behavior enters the 'idle' phase (`_playPhase = 'idle'`) until the scene starts it.

### Game Play Cycle Flow
1. The scene calls `startPlay()`, setting `_playPhase` to 'started' and invoking `onStart()`.
2. The scene calls `readyPlay()`, setting `_playPhase` to 'ready' and invoking `onReady()`.
3. During runtime, the scene calls `update(elapsed)` every frame if `active` is true.
4. The scene calls `stopPlay()`, setting `_playPhase` to 'idle', invoking `onStop()`, and then executing all registered cleanup functions via `_cleanups`.

### Editor/Pre-Scene Flow
1. The behavior can be called via `updateEditor(elapsed)` when the engine is in editor mode.
2. The behavior can be called via `prepareToShow()` repeatedly before the scene is visible, until it returns `true`.

## Changing it
### Implementing a New Behavior
1. Extend `EntityBehaviour` to create a new behavior class.
2. Override `onStart()` to execute logic when the entity becomes active in the scene.
3. Override `update(elapsed)` to define per-frame logic.
4. Override `destroy()` to release resources when the behavior is removed.

### Modifying Lifecycle Hooks
1. To change when setup logic runs, override `onStart()` (runs before first `update` in scene) or `onReady()` (runs after all started behaviors have run).
2. To register a cleanup action (e.g., removing a listener), call `this.own(cleanupFunction)` within the relevant lifecycle method.

## Contracts & pitfalls
- The `parent` property must be set by the runtime environment before any lifecycle method is called.
- `_cleanups` must be fully executed in `stopPlay()` to prevent resource leaks.
- `toJsonObject()` and `fromJson()` must be overridden if custom state needs to be persisted; otherwise, only `active` and `uuid` are serialized by default.
- `onStop()` runs before cleanup functions are executed in `stopPlay()`.

## Configuration
No configuration.
