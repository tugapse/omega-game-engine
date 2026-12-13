# Transform (`src/core/transform.ts`)

This file defines the `Transform` class, which manages the position, rotation, and scale of an entity in 3D space, handling both local and world-space coordinate transformations.

## Look here to
- How to calculate the world position given a parent's transform.
- Where to modify the matrix calculation when scale is non-uniform.
- How to convert between local Euler angles (degrees) and the internal quaternion representation.
- How to set the parent-child relationship between two `Transform` instances.

## Not here
- The definition of `SceneEntity`: see [../entities.md](/src/core/entities.md).
- The structure of serialized data: see [interfaces/json-serialized-data.md](/src/interfaces/json-serialized-data.md).
- The root entity structure: see [index.md](/src/index.md).

## How it works
### Calculating Model Matrix
1. The `current` getter checks the `_dirty` flag. If true, it calls `updateMatrices()`.
2. `updateMatrices()` first calculates the `_localMatrix` using `mat4.fromRotationTranslationScale` based on `_rotation`, `_position`, and `_scale`.
3. If a `_parent` exists, `_modelMatrix` is calculated as `_parent.current * _localMatrix`.
4. If no parent, `_modelMatrix` is a copy of `_localMatrix`.
5. The `_dirty` flag is set to false, and children are recursively updated.

### Setting World Position
1. If a `_parent` exists, the inverse of the parent's world matrix (`invParentWorld`) is calculated.
2. The new world position is transformed into local space using `vec3.transformMat4(this._position, newWorldPosition, invParentWorld)`.
3. If no parent, `_position` is directly copied.
4. `_dirty` is set to true.

### Setting World Rotation
1. If a `_parent` exists, the inverse of the parent's world rotation (`invParentWorldRot`) is calculated.
2. The new world rotation is obtained by multiplying the inverse parent rotation by the new world rotation: `quat.multiply(this._rotation, invParentWorldRot, newWorldRotation)`.
3. If no parent, `_rotation` is directly copied.
4. The quaternion is normalized, `updateEulerFromQuat()` is called, and `_dirty` is set to true.

### Setting World Scale
1. If a `_parent` exists, the local scale components are calculated by dividing the `newWorldScale` components by the parent's `worldScale` components.
2. If no parent, `_scale` is directly copied.
3. `_dirty` is set to true.

## Changing it
### Changing the Matrix Rotation Calculation
1. Modify the `matrixRotation` function to adjust how scale factors (`sx`, `sy`, `sz`) are derived from the input `mat4` if the current calculation fails for specific matrix structures.
2. Ensure the resulting quaternion is normalized using `quat.normalize(out, quat.fromMat3(out, r))`.

### Implementing a Custom Parent/Child Update Logic
1. Modify `updateMatrices()` to introduce a new conditional branch before calculating `_modelMatrix`.
2. If the condition is met, replace the `mat4.multiply` or `mat4.copy` logic with the new transformation sequence.
3. Ensure `child.setDirty(changed || child._dirty)` is called correctly to propagate changes.

## Contracts & pitfalls
- The `_dirty` flag must be set to `true` whenever `_position`, `_rotation`, or `_scale` are mutated via local or world setters.
- `worldPosition` and `worldScale` setters rely on the parent's `modelMatrix` being up-to-date (i.e., `_parent.current` must be correct).
- `worldRotationQuat` setter relies on `_parent.worldRotationQuat` being correct for inverse calculation.
- `matrixRotation` assumes that if the determinant is negative, the mirror is handled by setting `kx = -1 / sx`.
- `toEuler` assumes the default `gl-matrix` "zyx" order for quaternion conversion.

## Configuration
No configuration.
