## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Transform** | [src/core/transform.ts](/src/core/transform.ts) |

This component defines the `Transform` class, which manages the spatial properties (position, rotation, and scale) of an entity within a 3D scene. It is responsible for calculating the entity's local and world-space transformations, primarily through the `modelMatrix`. The class encapsulates the complex mathematics required to correctly propagate these transformations down a scene hierarchy, ensuring that changes in a parent affect all its children.

The `Transform` class serves as a core data model element within the application's scene graph architecture. It integrates with other domain objects like [SceneEntity](/src/entities.md) and utilizes serialization interfaces like [JsonSerializable](/src/interfaces/json-serialized-data.md) to allow for persistence. It provides both local (relative to the parent) and world-space accessors for manipulation.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `matrixRotation` | Function | Calculates the rotation quaternion from a full $4 \times 4$ matrix, handling non-uniform scaling correctly. |
| `toEuler` | Function | Converts a quaternion to Euler angles (in radians) using the ZYX rotation order convention. |
| `Transform` | Class | Manages the position, rotation, and scale of an entity in 3D space, handling hierarchical updates. |
| `Transform.modelMatrix` | Getter | Returns the current world transformation matrix of the entity. |
| `Transform.localPosition` | Getter | Returns the entity's position relative to its parent. |
| `Transform.localRotation` | Getter | Returns the entity's rotation in degrees relative to its parent. |
| `Transform.localRotationQuat` | Getter | Returns the entity's rotation as a quaternion relative to its parent. |
| `Transform.localScale` | Getter | Returns the entity's scale relative to its parent. |
| `Transform.worldPosition` | Getter/Setter | Returns or sets the entity's position in world space. |
| `Transform.worldRotationQuat` | Getter/Setter | Returns or sets the entity's rotation as a quaternion in world space. |
| `Transform.worldRotation` | Getter/Setter | Returns or sets the entity's rotation as Euler angles (in degrees) in world space. |
| `Transform.worldScale` | Getter/Setter | Returns or sets the entity's scale in world space. |
| `Transform.parent` | Getter | Returns the parent `Transform` object, or `null`. |
| `Transform.children` | Getter | Returns a read-only array of child `Transform` objects. |
| `Transform.setLocalPosition` | Method | Sets the entity's position in local space. |
| `Transform.setLocalRotation` | Method | Sets the entity's rotation in local space using Euler angles (degrees). |
| `Transform.setLocalScale` | Method | Sets the entity's scale in local space. |
| `Transform.setWorldPosition` | Method | Sets the entity's position in world space. |
| `Transform.setWorldRotation` | Method | Sets the entity's rotation in world space using Euler angles (degrees). |
| `Transform.setWorldScale` | Method | Sets the entity's scale in world space. |
| `Transform.translate` | Method | Translates the entity's local position by the given vector. |
| `Transform.rotate` | Method | Rotates the entity in local space by the given Euler angles (degrees). |
| `Transform.scale` | Method | Scales the entity's local scale by the given vector. |
| `Transform.setParent` | Method | Changes the parent of the entity, updating the hierarchy. |
| `Transform.lookAt` | Method | Orientates the entity to face a target point, using an optional world up vector. |
| `Transform.toJsonObject` | Method | Serializes the transform state into a `JsonSerializedData` object. |
| `Transform.fromJson` | Method | Deserializes the transform state from a `JsonSerializedData` object. |
| `Transform.rotateByQuat` | Method | Rotates the entity by an additional quaternion in local space. |
| `Transform.setDirty` | Method | Manually sets the dirty flag, forcing matrix recalculation on next access. |
| `Transform.setLocalRotationQuat` | Method | Sets the entity's rotation directly using a quaternion. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class maintains a dirty flag (`_dirty`). When accessed, the `current` getter triggers `updateMatrices()` if dirty. This method calculates the local transformation matrix from local position, rotation, and scale. If a parent exists, the final `_modelMatrix` is computed by multiplying the parent's current matrix by the local matrix. World space properties (like `worldPosition`) are derived by transforming the local state using the parent's world matrix. The `lookAt` method constructs a view matrix from the target and world up, extracts the rotation, and sets the `worldRotationQuat`.
- **Side Effects:** Mutates internal state (`_position`, `_rotation`, `_scale`, `_modelMatrix`, `_dirty`) and modifies the structure of the scene graph by calling `setParent` which manipulates the `_children` array of the parent.
- **Error Handling:** The `matrixRotation` function includes fallback logic (`|| 1`) when calculating axis magnitudes to prevent division by zero if matrix components are zero.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`, `uuid`
- **Internal:** [../entities.md](/src/entities.md), [../interfaces/json-serialized-data.md](/src/interfaces/json-serialized-data.md), [./json-serializable.md](/src/core/json-serializable.md), [./vector.md](/src/core/vector.md)