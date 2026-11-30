## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Vector2, Vector3, Vector4** | [core/vector.ts](/core/vector.ts) |

This component provides a set of classes (`Vector2`, `Vector3`, `Vector4`) designed to represent mathematical vectors of varying dimensions (2D, 3D, 4D). These classes wrap the underlying high-performance vector types provided by the `gl-matrix` library, offering a strongly typed, object-oriented interface to vector operations within the application.

These vector classes form a core part of the application's data model, specifically handling geometric and positional data. They implement serialization and deserialization logic via the `JsonSerializable` interface, allowing vector states to be persisted and loaded correctly, integrating them seamlessly with data structures defined in [../interfaces](/../interfaces.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `Vector2` | Class | Represents a 2D vector, inheriting from `JsonSerializable`. Provides getters/setters for `x` and `y`. |
| `Vector2.className` | Static Property | Returns the string identifier "Vector2". |
| `Vector2.vector` | Getter | Returns the internal `vec2` instance from `gl-matrix`. |
| `Vector2.x` | Getter/Setter | Accessor for the x-component (index 0). |
| `Vector2.y` | Getter/Setter | Accessor for the y-component (index 1). |
| `Vector2.constructor` | Constructor | Creates a new `Vector2` instance, defaulting components to 0. |
| `Vector2.fromJson` | Method | Deserializes the vector state from a `JsonSerializedData` object. |
| `Vector2.toJsonObject` | Method | Serializes the vector state into a `JsonSerializedData` object. |
| `Vector2.set` | Method | Sets both the x and y components of the vector. |
| `Vector3` | Class | Represents a 3D vector, inheriting from `Vector2`. Provides getters/setters for `x`, `y`, and `z`. |
| `Vector3.className` | Static Property | Returns the string identifier "Vector3". |
| `Vector3.vector` | Getter | Returns the internal `vec3` instance from `gl-matrix`. |
| `Vector3.x` | Getter/Setter | Accessor for the x-component (index 0). |
| `Vector3.y` | Getter/Setter | Accessor for the y-component (index 1). |
| `Vector3.z` | Getter/Setter | Accessor for the z-component (index 2). |
| `Vector3.constructor` | Constructor | Creates a new `Vector3` instance, defaulting components to 0. |
| `Vector3.fromJson` | Method | Deserializes the vector state from a `JsonSerializedData` object. |
| `Vector3.toJsonObject` | Method | Serializes the vector state into a `JsonSerializedData` object. |
| `Vector3.set` | Method | Sets the x, y, and z components of the vector. |
| `Vector4` | Class | Represents a 4D vector, inheriting from `Vector3`. Provides getters/setters for `x`, `y`, `z`, and `w`. |
| `Vector4.className` | Static Property | Returns the string identifier "Vector4". |
| `Vector4.vector` | Getter | Returns the internal `vec4` instance from `gl-matrix`. |
| `Vector4.x` | Getter/Setter | Accessor for the x-component (index 0). |
| `Vector4.y` | Getter/Setter | Accessor for the y-component (index 1). |
| `Vector4.z` | Getter/Setter | Accessor for the z-component (index 2). |
| `Vector4.w` | Getter/Setter | Accessor for the w-component (index 3). |
| `Vector4.constructor` | Constructor | Creates a new `Vector4` instance, defaulting components to 0. |
| `Vector4.fromJson` | Method | Deserializes the vector state from a `JsonSerializedData` object. |
| `Vector4.toJsonObject` | Method | Serializes the vector state into a `JsonSerializedData` object. |
| `Vector4.set` | Method | Sets the x, y, z, and w components of the vector. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The classes wrap `gl-matrix` types (`vec2`, `vec3`, `vec4`) to provide property accessors (`x`, `y`, `z`, `w`) over the underlying array structure. Inheritance is used to extend dimensionality (e.g., `Vector3` extends `Vector2`). Serialization relies on overriding `fromJson` and `toJsonObject` to map component values to and from a standardized `JsonSerializedData` structure.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../interfaces](/../interfaces.md), [./json-serializable](/./json-serializable.md)