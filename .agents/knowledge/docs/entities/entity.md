# SceneEntity (`src/entities/entity.ts`)

This file defines `SceneEntity`, the base class for all entities in the engine, managing its transform, collection of behaviors, and state for serialization.

## Look here to
- How to create a new `SceneEntity` instance with a specific name or transform.
- Where to find the entity's unique type name or static class identifier.
- How to add or remove `EntityBehaviour` components from an entity.
- What properties control if an entity is active, visible, or transient.
- How to serialize or deserialize the entity's state to/from a JSON structure.
- How to perform a deep copy of an existing entity instance.

## Not here
- The definition of `EntityBehaviour` logic: see [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The structure of the `Transform` component: see [core/transform.md](/core/transform.md).
- The definition of `JsonSerializable` contract: see [core/json-serializable.md](/core/json-serializable.md).
- The structure of the serialized data format: see [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).

## How it works
### Instantiating a SceneEntity
1. Call `SceneEntity.instanciate(name, transform)` to create a new instance.
2. If no valid `transform` is provided, a new `Transform` is created.
3. The constructor sets the entity's name and links its `transform` to `this` as its parent.

### Updating the Entity
1. Call `entity.update(ellapsed)` to start the update cycle.
2. If `this.active` is false, the update exits immediately.
3. `this.transform.updateMatrices()` is called to update spatial data.
4. The code iterates over `this.behaviours` and calls `behaviour.update(ellapsed)` only for behaviors where `b.active` is true.

### Drawing the Entity
1. Call `entity.draw()` to initiate rendering.
2. If `this.active` is false, the draw exits immediately.
3. The code iterates over `this.behaviours` and calls `behaviour.draw()` only for behaviors where `b.active` is true.

### Serialization Flow
1. Call `entity.toJsonObject()` to serialize.
2. The entity calls `this.serializeAutomatically()` to get base data.
3. `prefabIds` and `prefabOverrides` are conditionally added to the result if `this.prefabUri` is set and `this.prefabIds` is populated.
4. The entity iterates over `this.behaviours` and calls `b.toJsonObject()` for each.
5. Call `entity.fromJson(jsonObject)` to deserialize.
6. The entity calls `this.deserializeAutomatically(rest)` for base data.
7. `prefabIds` and `prefabOverrides` are manually reconstructed from the input JSON object.

## Changing it
### Modifying Entity Lifecycle Hooks
1. To change what happens when an entity is initialized, modify the `initialize()` method.
2. To change the logic when an entity is destroyed, modify the `destroy()` method, ensuring all attached behaviors are cleaned up.
3. To change the update logic, modify the `update(ellapsed)` method, paying attention to the `!this.active` guard clause.

### Altering Prefab Linking Behavior
1. To change how `prefabIds` or `prefabOverrides` are handled during serialization, modify `toJsonObject()`.
2. To change how these properties are restored from saved data, modify `fromJson(jsonObject)`.
3. Ensure that if `prefabUri` is present, the logic correctly maps IDs and overrides.

## Contracts & pitfalls
- `this.transform.parentEntity` must be set correctly in the constructor to maintain the scene hierarchy.
- `behaviours` must be initialized via `addBehaviour` to ensure `behaviour.initialize()` is called and `behaviour.parent` is set.
- `fromJson` expects `prefabOverrides` to be a string that can be parsed if it exists in the input JSON structure.
- `behaviours` are iterated over in `update` and `draw` only if `b.active` is true; inactive behaviors are skipped.

## Configuration
No configuration.
