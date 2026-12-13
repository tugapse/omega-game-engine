# RotateBehaviour (`src/behaviours/rotate-behaviour.ts`)

This file implements the `RotateBehaviour`, which modifies an entity's transformation by applying continuous rotational updates over time.

## Look here to
- How to adjust the rotation speed of an entity.
- Where to set the axis of rotation for the `RotateBehaviour`.
- How to ensure the `RotateBehaviour` correctly serializes and deserializes its state.
- What the `update` method does to the entity's transform based on elapsed time.

## Not here
- The definition of the base `EntityBehaviour` class ([./entity-behaviour.md]).
- The structure of the `Vector3` used for rotation angles ([../core/vector.md]).
- The structure of the data used for serialization ([../interfaces/json-serialized-data.ts]).

## How it works
### Updating Rotation
1. The `update(ellapsed: number)` method is called.
2. It calculates `velocity` as `this.speed * ellapsed`.
3. It calls `this.transform.rotate()` using the components of `this.rotationAngle` scaled by `velocity` for X, Y, and Z axes.

### Serialization
1. `toJsonObject()` calls `this.serializeAutomatically()` to produce a `JsonSerializedData` object.
2. `fromJson(jsonObject: JsonSerializedData)` calls `super.fromJson(jsonObject)` followed by `this.deserializeAutomatically(jsonObject)` to restore state.

## Changing it
### Adjusting Rotation Speed
1. Modify the `speed` property in `RotateBehaviour`.
2. Ensure any consuming system correctly reads the updated `speed` value.

### Changing Rotation Axis
1. Modify the `rotationAngle` property in `RotateBehaviour`.
2. Verify that the entity's transformation logic correctly interprets the new angle components.

## Contracts & pitfalls
- The `rotationAngle` is initialized to `new Vector3(0, 1, 0)` (Y-axis rotation) if not explicitly set.
- The `update` method relies on `this.transform` being available and having a `rotate` method that accepts three scalar rotation values.
- State persistence relies on `serializeAutomatically()` and `deserializeAutomatically()` correctly handling the `rotationAngle` and `speed`.

## Configuration
No configuration.
