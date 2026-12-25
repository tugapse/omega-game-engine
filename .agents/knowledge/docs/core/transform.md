# Transform (`src/core/transform.ts`)

This file defines the `Transform` class, which manages the position, rotation, and scale of an entity within the scene graph, handling both local and world space transformations.

## Look here to
- How to calculate the world position or rotation from a local transform state.
- How to change the parent-child relationship of a `Transform` instance.
- Where to find the model matrix for rendering or spatial queries.
- How to serialize or deserialize the transform state to/from JSON.
- How to implement a `lookAt` operation to orient the transform towards a target.

## Not here
- The definition of `SceneEntity` itself, which holds the `Transform` ([../entities.md](/src/core/entities.md)).
- The structure of the serialized data, which is defined in `JsonSerializedData` ([../interfaces/json-serialized-data.md](/src/interfaces/json-serialized-data.md)).
- The main entry point for scene graph operations ([../index.md](/src/index.md)).

## How it works
### Calculating Model Matrix
1. Accessing `modelMatrix` triggers the check: if `_dirty` is true, `updateMatrices()` is called.
2. `updateMatrices()` calculates the `_localMatrix` from `_rotation`, `_position`, and `_scale`.
3. If a `_parent` exists, `_modelMatrix` is calculated as `_parent.current * _localMatrix`. Otherwise, `_modelMatrix` equals `_localMatrix`.
4. `_version` is incremented, and `_dirty` is set to false.
5. `updateMatrices()` recursively calls `updateMatrices()` on all children, passing the updated dirty state.

### Setting World Position
1. If `_parent` exists, the inverse of the parent's world matrix (`invParentWorld`) is calculated.
2. The new world position is transformed into the local space using `vec3.transformMat4(this._position, newWorldPosition, invParentWorld)`.
3. If no parent, `_position` is directly copied from `newWorldPosition`.
4. `_dirty` is set to true.

### Setting World Rotation
1. If `_parent` exists, the inverse of the parent's world rotation (`invParentWorldRot`) is calculated.
2. The new local rotation (`this._rotation`) is calculated by multiplying `invParentWorldRot` by `newWorldRotation`.
3. If no parent, `_rotation` is directly copied from `newWorldRotation`.
4. `_rotation` is normalized, `updateEulerFromQuat()` is called, and `_dirty` is set to true.

## Changing it
### Changing Parent/Child Hierarchy
1. Call `setParent(newParent)` on the target `Transform`.
2. If the old parent exists, locate and remove the target from its `_children` array.
3. Set the target's `_parent` to `newParent` and add the target to `newParent._children` (if `newParent` is not null).
4. Ensure `_dirty` is set to true on the target.

### Modifying Local Transform Values
1. To change position, call `setLocalPosition(x, y, z)` or `translate(x, y, z)`.
2. To change rotation, call `setLocalRotation(x, y, z)` or `rotate(x, y, z)`.
3. To change scale, call `setLocalScale(x, y, z)` or `scale(x, y, z)`.
4. In all cases, ensure `_dirty` is set to true.

## Contracts & pitfalls
- World space setters (`worldPosition`, `worldRotationQuat`, `worldScale`) automatically calculate the corresponding local state and set `_dirty = true`.
- Accessing `modelMatrix` (via `current`) forces a recalculation if `_dirty` is true, which cascades updates down the hierarchy.
- `worldRotationQuat` calculation uses `Transform.rotationOf`, which is specifically designed to handle non-uniform scaling by normalizing the resulting quaternion.
- Setting `worldScale` relies on division by the parent's `worldScale`; if the parent scale component is zero, this will result in division by zero errors.
- `lookAt` relies on `worldPosition` being accurate; if the transform is dirty, the resulting orientation may be based on stale data until `updateMatrices` runs.

## Configuration
No configuration.
