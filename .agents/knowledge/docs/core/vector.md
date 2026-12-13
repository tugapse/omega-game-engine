# Vector Math Types (`src/core/vector.ts`)

This file defines serializable classes for fixed-dimension mathematical vectors (Vector2, Vector3, Vector4) built upon the `gl-matrix` library.

## Look here to
- How to modify the serialization/deserialization logic for `Vector2` or `Vector3` when loading from JSON.
- Change the underlying vector type or dimension (e.g., adding Vector5) by extending the appropriate base class.
- Adjust the default values used when instantiating a vector (e.g., `Vector2(x, y)`).
- Understand how `Vector3` inherits and overrides methods from `Vector2` for Z-component handling.

## Not here
- Vector operations (addition, dot product): These are handled by the underlying `gl-matrix` functions, accessed via the `.vector` getter.
- Interface definitions: `JsonSerializedData` and `JsonSerializable` are imported from `../interfaces` and `./json-serializable` respectively.

## How it works
### Instantiating Vector2
1. A `Vector2` is created using `new Vector2(x, y)`, initializing the internal `_vec` using `vec2.fromValues(x, y)`.
2. The constructor calls `super("Vector2")` to set the type identifier.

### Serializing Vector2
1. `toJsonObject()` is called, which constructs a JSON object containing `type`, `className`, `x`, and `y`.

### Deserializing Vector2
1. `fromJson(jsonObject)` is called, which first calls `super.fromJson(jsonObject)` and then explicitly sets `this.x` and `this.y` from the input object.

### Instantiating Vector3
1. A `Vector3` is created using `new Vector3(x, y, z)`, which calls `super(x, y)` (Vector2 constructor) and then initializes its specific `_vec` using `vec3.fromValues(x, y, z)`.

### Serializing Vector3
1. `toJsonObject()` calls `super.toJsonObject()` to get the base Vector2 serialization, then overrides the result to include `className: Vector3.className` and the `z` component.

### Deserializing Vector3
1. `fromJson(jsonObject)` calls `super.fromJson(jsonObject)` and then explicitly sets `this.z` from the input object.

### Instantiating Vector4
1. A `Vector4` is created using `new Vector4(x, y, z, w)`, which calls `super(x, y, z)` (Vector3 constructor) and initializes its specific `_vec` using `vec4.fromValues(x, y, z, w)`.

### Serializing Vector4
1. `toJsonObject()` calls `super.toJsonObject()` to get the base Vector3 serialization, then overrides the result to include `className: Vector4.className` and the `w` component.

## Changing it
### Adding a Vector5 type
1. Create a new class, `Vector5`, extending `Vector4`.
2. Define `protected override _className = "Vector5"` and the internal `_vec: vec5` (assuming `vec5` exists in `gl-matrix`).
3. Implement `constructor(x, y, z, w, v)` calling `super(x, y, z, w)` and initializing `_vec` with `vec5.fromValues(...)`.
4. Implement `fromJson` and `toJsonObject` to handle the fifth component (`v`).

## Contracts & pitfalls
- Inheritance chain: `Vector4` relies on `Vector3` correctly handling its base components, and `Vector3` relies on `Vector2` for `x` and `y`.
- Serialization consistency: `Vector3` and `Vector4` must correctly merge the results of `super.toJsonObject()` to ensure all parent components are present in the final JSON structure.
- Component access: Accessing components via `x`, `y`, `z`, or `w` relies on the underlying `gl-matrix` array indexing (`[0]`, `[1]`, etc.) being consistent with the vector dimension.

## Configuration
No configuration.
