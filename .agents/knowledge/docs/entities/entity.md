# SceneEntity (`src/entities/entity.ts`)

This file defines `SceneEntity`, the base class for all entities in the engine, managing its transform, state, and attached behaviors.

## Look here to
- How to create a new `SceneEntity` instance with a specific name and transform.
- Where to find the entity's type identifier (`type` or `entityType`).
- How to iterate over all entities within a hierarchy (e.g., `descendants()` or `tree()`).
- How to serialize or deserialize the entity's state to/from JSON.
- How to add or remove `EntityBehaviour` components from an entity.
- What properties control visibility (`show`) or update frequency (`updateInEditor`).

## Not here
- The definition of individual behaviors: detailed logic is in [behaviours/entity-behaviour.md].
- The structure of the scene container: managed by the `Scene` type imported from `./scene`.
- The definition of serialization data structure: defined in [interfaces/json-serialized-data.ts].
- The logic for prefab overrides: detailed in [prefab/prefab-overrides.ts].

## How it works
### Instantiating an Entity
1. Call `SceneEntity.instanciate(name, transform)` to create a new instance.
2. If no `transform` is provided, a new `Transform` is created.
3. The constructor sets the entity's name and links its transform to itself as the parent.

### Entity Lifecycle Flow
1. Call `initialize()`: Iterates over all attached `behaviours` and calls `initialize()` on each. Sets `destroyed` to false and updates the transform matrices. It also runs an initial update (time 0) for behaviors flagged with `updatesOutsideGame`.
2. Call `update(ellapsed)`: If `active` is true, it updates the transform matrices and then iterates over `behaviours`, calling `update(ellapsed)` only if the behavior is active and meets specific phase criteria (`updatesOutsideGame` or `playPhase === 'ready'`).
3. Call `updateInEditMode(ellapsed)`: If `active` is true, it filters `behaviours` to only include those active, marked for editor updates, and running outside the game loop, then updates them.
4. Call `draw()`: If `active` is true, it iterates over all active `behaviours` and calls `draw()` on each.
5. Call `destroy()`: Iterates over all `behaviours`, calls `SceneEntity.stopPlaying(behaviour)` if the phase is not 'idle', and then calls `behaviour.destroy()`, finally setting `destroyed` to true.

### Serialization Flow
1. Call `toJsonObject()`: Calls `serializeAutomatically()` to get the base state. It then conditionally adds `prefabIds` and `prefabOverrides` if `prefabUri` is set and `prefabIds` exist. Finally, it maps all attached `behaviours` to their JSON representation using `b.toJsonObject()`.
2. Call `fromJson(jsonObject)`: Calls `super.fromJson(jsonObject)`. It then deserializes the rest of the data using `deserializeAutomatically(rest)` and explicitly reconstructs `prefabIds` and `prefabOverrides` from the input object.

## Changing it
### Modifying Entity Hierarchy Traversal
1. Modify the logic within `descendants()` to change how children are collected (e.g., changing traversal order or filtering).
2. If changing traversal logic, ensure `tree()` respects the new ordering, as it relies on `descendants()`.

### Altering Entity Initialization Behavior
1. Adjust the logic inside `initialize()` to change when `transform.updateMatrices()` is called or how `updatesOutsideGame` behaviors are handled during setup.
2. If changing initialization, verify that `instanciate()` correctly sets up the initial state before `initialize()` is called.

### Changing Serialization Inclusion Rules
1. Modify `toJsonObject()` to include or exclude specific entity properties (like `tag` or `entityType`) during serialization.
2. If adding a new property, ensure the corresponding deserialization logic is added to `fromJson()` to correctly populate it.

## Contracts & pitfalls
- `transform.parentEntity` must be set correctly in the constructor to maintain the entity-transform link.
- `behaviours` array must be managed carefully; `removeBehaviour` correctly calls `stopPlaying` and `destroy` on the removed behavior.
- `fromJson` relies on `deserializeAutomatically` to handle non-prefab-related fields correctly.
- `prefabIds` and `prefabOverrides` are only added to the serialized output if `prefabUri` is present and `prefabIds` is populated.
- `descendants()` relies on the `transform.children` structure being accurate.

## Configuration
No configuration.
