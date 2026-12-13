# SceneEntity (`src/entities/entity.ts`)

This file defines `SceneEntity`, the base class for all entities in the engine, managing its transform, behaviors, and serialization state.

## Look here to
- How to create a new `SceneEntity` instance with a specific transform?
- Where is the logic for updating an entity and its attached behaviors?
- How should I modify the entity's state when deserializing from a JSON object?
- What properties control whether an entity is rendered or updated in the editor?
- How do I clone an existing `SceneEntity` instance?

## Not here
- The definition of individual entity behaviors: handled by [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The structure of the entity's transform: defined in [core/transform.ts](/core/transform.md).
- The definition of entity types: found in [enums/entity-type.enum.ts](/enums/entity-type.enum.md).
- The structure of the data used for serialization: defined in [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).

## How it works
### Instantiating a new entity
1. Call `SceneEntity.instanciate(name, transform)` to create a new instance.
2. If no valid `transform` is provided, a new `Transform` is created.
3. The constructor sets the entity's name and links its transform back to `this` as its parent.

### Updating the entity state
1. Call `entity.update(ellapsed)` to begin the update cycle.
2. If `this.active` is false, the function returns immediately.
3. `this.transform.updateMatrices()` is called to update world matrices.
4. The function iterates over `this.behaviours`, filtering for those where `b.active` is true, and calls `behaviour.update(ellapsed)` on each.

### Drawing the entity
1. Call `entity.draw()` to render the entity.
2. If `this.active` is false, the function returns immediately.
3. The function iterates over `this.behaviours`, filtering for those where `b.active` is true, and calls `behaviour.draw()` on each.

### Serialization/Deserialization
1. To serialize, call `entity.toJsonObject()`, which first calls `this.serializeAutomatically()`. It then selectively includes `prefabIds` and `prefabOverrides` only if `prefabUri` is set and `prefabIds` is non-empty.
2. To deserialize, call `entity.fromJson(jsonObject)`, which calls `super.fromJson(jsonObject)` and then uses `deserializeAutomatically(rest)` on the remaining properties.

## Changing it
### Modifying entity lifecycle flags
1. Change the default value of `active` or `show` on `SceneEntity`.
2. If changing defaults affects serialization, ensure `toJsonObject` and `fromJson` handle the new default state correctly.

### Adding a new entity property
1. Add the new property to `SceneEntity`.
2. If the property needs to be serialized, implement logic in `toJsonObject` and `fromJson` to handle its inclusion/parsing.

## Contracts & pitfalls
- The `transform` property must always be initialized and its `parentEntity` set correctly during construction.
- `behaviours` are initialized via `addBehaviour`, which automatically calls `behaviour.initialize()`.
- `toJsonObject` explicitly deletes `prefabIds` and `prefabOverrides` from the base serialization result before conditionally re-adding them, which must be respected during deserialization.
- `destroy()` must be called to ensure all attached behaviors run their cleanup logic via `behaviour.destroy()`.

## Configuration
No configuration.
