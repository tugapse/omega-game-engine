# Color (`src/core/color.ts`)

This file defines the `Color` class, which encapsulates RGBA color values using a `gl-matrix` vec4 and implements serialization/deserialization logic.

## Look here to
- How to convert a `Color` instance into a `vec3` for graphics operations.
- Where to find the default RGBA values when creating a new `Color`.
- How to serialize a `Color` object into `JsonSerializedData`.
- How to perform linear interpolation (`lerp`) between two `Color` instances.
- How to create a `Color` instance directly from a `JsonSerializedData` object.

## Not here
- The definition of `JsonSerializable` or `JsonSerializedData` (see [interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md)).
- The underlying vector math functions (provided by `gl-matrix`).

## How it works
### Creating a Color instance
1. Instantiate `Color` using `new Color(r, g, b, a)` or the default constructor.
2. The constructor initializes the internal `this.vector` using `vec4.fromValues(r, g, b, a)`.

### Deserializing a Color from JSON
1. Call `Color.createFromJsonData(jsonData)` passing in the `JsonSerializedData`.
2. This calls the instance's `fromJson(jsonObject)` method, which updates `this.vector` components using the values from `jsonObject["r"]`, `jsonObject["g"]`, `jsonObject["b"]`, and `jsonObject["a"]`.

### Serializing a Color to JSON
1. Call `instance.toJsonObject()`.
2. This calls `super.toJsonObject()` and merges it with the current `r`, `g`, `b`, and `a` properties.

### Linear Interpolation
1. Call `Color.lerp(a, b, t)` providing two `Color` instances and a factor `t`.
2. A new `Color` instance (`out`) is created.
3. `vec4.lerp` is used on `out.vector` using the vectors from `a` and `b` with factor `t`.
4. The new `Color` instance (`out`) is returned.

## Changing it
### Modifying the default color values
1. Change the default arguments in the `constructor` signature: `constructor(r: number = X, g: number = Y, b: number = Z, a: number = W)`.
2. If the change affects serialization, ensure `toJsonObject` and `fromJson` handle the new defaults correctly.

### Changing how color is serialized
1. Modify the `toJsonObject()` method to include or exclude specific components from the returned `JsonSerializedData`.
2. If components are added, update `fromJson()` to correctly read those new keys from the input `JsonSerializedData`.

## Contracts & pitfalls
- The internal `this.vector` must always be a valid `vec4` from `gl-matrix` to maintain correct color representation.
- When deserializing via `fromJson`, the input `JsonSerializedData` *must* contain keys "r", "g", "b", and "a" for the color to be correctly reconstructed.
- The `lerp` method assumes the input colors (`a` and `b`) are valid instances of `Color`.
- The `clone()` method relies on the constructor accepting four numeric arguments derived from `this.vector`.

## Configuration
No configuration.
