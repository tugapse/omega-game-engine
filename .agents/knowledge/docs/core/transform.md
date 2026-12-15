# Transform (`src/core/transform.ts`)

This file defines the `Transform` class, which manages the position, rotation, and scale of an entity within a scene graph, handling both local and world-space transformations.

## Look here to
- How do I calculate the world position of an entity given its parent's transform?
- Where is the logic to convert a world rotation quaternion into Euler angles in degrees?
- How do I ensure the model matrix is correctly updated when local position or scale changes?
- What is the process for serializing/deserializing a `Transform` state to/from JSON?
- How can I apply a rotation to a transform using a quaternion relative to its current orientation?

## Not here
- The definition of `SceneEntity` itself: found in [../entities](/src/core/entities.md).
- The structure of the serialized data object: defined in [interfaces/json-serialized-data.ts](/src/interfaces/json-serialized-data.md).
- The root entry point for scene graph operations: likely in [index.ts](/src/index.md).

## How it works
### Calculating Model Matrix
1. Accessing `transform.modelMatrix` triggers the `current` getter.
2. If `_dirty` is true, `updateMatrices()` is called.
3. `updateMatrices()` calculates `_localMatrix` using `mat4.fromRotationTranslationScale` based on `_rotation`, `_position`, and `_scale`.
4. If a `_parent` exists, `_modelMatrix` is calculated as `_parent.current * _localMatrix`.
5. If no parent, `_modelMatrix` is copied from `_localMatrix`.
6. `_dirty` is set to false, and children are notified to update their dirty state.

### Setting World Position
1. When `transform.worldPosition` is set, it checks for a `_parent`.
2. If a parent exists, the parent's model matrix is inverted (`mat4.invert`).
3. The new world position is transformed into local space using the inverse parent matrix (`vec3.transformMat4`).
4. If no parent, the local position (`_position`) is directly set to the new world position.
5. `_dirty` is set to true.

### Setting World Rotation
1. When `transform.worldRotationQuat` is set, it checks for a `_parent`.
2. If a parent exists, the parent's world rotation is inverted (`quat.invert`).
3. The new local rotation (`_rotation`) is calculated by multiplying the inverse parent rotation by the new world rotation (`quat.multiply`).
4. If no parent, `_rotation` is directly set.
5. The rotation is normalized, `updateEulerFromQuat()` is called, and `_dirty` is set to true.

### Serialization/Deserialization
1. `toJsonObject()` gathers `uuid`, `parent` UUID, and local `position`, `rotation` (degrees), and `scale` into a `JsonSerializedData` object.
2. `fromJson()` uses `setLocalPosition`, `setLocalRotation`, and `setLocalScale` to apply the values from the `JsonSerializedData` object, setting `_dirty` to true.

## Changing it
### Modifying World Position Calculation
1. Change the logic inside `worldPosition` setter in `Transform`.
2. If the parent's inverse matrix calculation needs adjustment, ensure `mat4.invert` is used correctly on `this._parent.modelMatrix`.
3. If the fallback for no parent needs modification, adjust the `else` block in the setter.

### Changing Rotation Conversion Logic
1. Modify the `toEuler` helper function (if it were external, but here it's internal logic) or the `updateEulerFromQuat` method.
2. If the conversion needs to handle gimbal lock differently, update `toEuler` or the subsequent scaling in `updateEulerFromQuat`.
3. Ensure `setLocalRotation` correctly calls `quat.fromEuler` with the desired input units (degrees).

## Contracts & pitfalls
- The `modelMatrix` getter relies on `_dirty` being correctly managed; if state changes but `_dirty` is not set, the matrix will be stale.
- World setters (`worldPosition`, `worldRotationQuat`, `worldScale`) automatically calculate local state based on the parent's current state; altering parent state after setting world state requires re-evaluation.
- `worldRotationQuat` setter relies on `this._parent.worldRotationQuat` being up-to-date; if the parent's matrix hasn't been updated, the resulting local rotation will be incorrect.
- The `matrixRotation` function assumes the input matrix might be non-uniform scaled and handles potential mirroring via determinant check.
- The `lookAt` method relies on `vec3.normalize` and `vec3.cross` producing stable results; zero-length vectors in inputs can cause issues.

## Configuration
No configuration.
