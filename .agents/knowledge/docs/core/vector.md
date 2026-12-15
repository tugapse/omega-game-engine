# Vector Math Types (`src/core/vector.ts`)

This file defines concrete, serializable classes for 2D, 3D, and 4D mathematical vectors, backed by `gl-matrix` types.

## Look here to
- Implement a new vector dimension (e.g., Vector5) by extending the appropriate base class.
- Modify how vector components are serialized or deserialized when saving/loading state.
- Change the default initialization values for any vector type.
- Adjust the underlying `gl-matrix` type used for a specific vector dimension.

## Not here
- Vector operations (addition, dot products, etc.): These are handled by the underlying `gl-matrix` library functions.
- Core application routing logic: This file is purely for data structure definition.

## How it works
### Creating Vector2
1. An instance of `Vector2` is created, initializing `_vec` using `vec2.fromValues(x, y)`.
2. The constructor calls `super("Vector2")` to initialize the base `JsonSerializable` state.

### Creating Vector3
1. An instance of `Vector3` is created, calling `super(x, y)` (which initializes the base `Vector2` state).
2. The constructor then initializes `_vec` using `vec3.fromValues(x, y, z)`.

### Creating Vector4
1. An instance of `Vector4` is created, calling `super(x, y, z)` (which initializes the base `Vector3` state).
2. The constructor then initializes `_vec` using `vec4.fromValues(x, y, z, w)`.

### Serialization (toJSONObject)
1. `Vector2.toJsonObject` creates a JSON object containing `type`, `className`, `x`, and `y`.
2. `Vector3.toJsonObject` calls `super.toJsonObject()` to get the base structure, then overrides it by adding `className` and `z`.
3. `Vector4.toJsonObject` calls `super.toJsonObject()` to get the base structure, then overrides it by adding `className` and `w`.

### Deserialization (fromJson)
1. `Vector2.fromJson` calls `super.fromJson(jsonObject)` and then sets `this.x` and `this.y` from the input JSON.
2. `Vector3.fromJson` calls `super.fromJson(jsonObject)` and then sets `this.z` from the input JSON.
3. `Vector4.fromJson` calls `super.fromJson(jsonObject)` and then sets `this.x`, `this.y`, `this.z`, and `this.w` from the input JSON.

## Changing it
### Adding a Vector5 type
1. Create a new class `Vector5` extending `Vector4`.
2. Define `protected override _className = "Vector5"` and `protected override _vec: vec5`.
3. Implement `constructor` using `vec5.fromValues(x, y, z, w, v)`.
4. Implement `fromJson` and `toJsonObject` to handle the fifth component (`v`).

## Contracts & pitfalls
- Vector inheritance relies on `Vector2` providing the base structure for `Vector3`, and `Vector3` providing the base structure for `Vector4`.
- `Vector3` and `Vector4` override methods (`fromJson`, `toJsonObject`, `set`) to correctly incorporate their extra dimensions while maintaining the base class's serialization structure.
- The `fromJson` method relies on the input `JsonSerializedData` containing keys matching the vector's dimension (e.g., `jsonObject["z"]` for `Vector3`).

## Configuration
No configuration.
