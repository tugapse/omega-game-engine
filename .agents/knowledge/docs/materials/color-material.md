# ColorMaterial (`src/materials/color-material.ts`)

This file defines the `ColorMaterial` class, which represents a simple material whose state is defined solely by a single `Color` property and implements serialization/deserialization logic.

## Look here to
- How to serialize a `ColorMaterial` instance into a `JsonSerializedData` object.
- How to reconstruct a `ColorMaterial` instance from a `JsonSerializedData` object.
- Where to find the static factory method to create a new `ColorMaterial`.
- What the structure of the `color` property is when serializing/deserializing.

## Not here
- The definition or structure of the `Color` object itself ([core/color.md](/core/color.md)).
- The base implementation of serialization/deserialization ([core/json-serializable.ts](/core/json-serializable.ts)).
- The structure of the data container used for serialization ([interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts)).

## How it works
### Instantiating ColorMaterial
1. Call `ColorMaterial.instanciate()` to create a new instance.
2. The constructor initializes the base class and sets the default `color` property to a new `Color()` instance.

### Serializing ColorMaterial
1. Call `toJsonObject()` on the instance.
2. The method calls `super.toJsonObject()` to get base properties.
3. It then merges the base object with `name` (from `this.name`) and the serialized form of `this.color` (via `this.color.toJsonObject()`).

### Deserializing ColorMaterial
1. Call `fromJson(jsonObject)` on the instance, passing in the `JsonSerializedData`.
2. The method calls `super.fromJson(jsonObject)` to handle base properties.
3. It sets `this.name` from `jsonObject['name']`.
4. It reconstructs `this.color` by calling `Color.createFromJsonData(jsonObject['color'])`.

## Changing it
### Changing the default color upon instantiation
1. Modify the `constructor` to initialize `this.color` with a different default `Color` object or value.

### Modifying serialization output for color
1. Update the `toJsonObject()` method to alter how `this.color` is represented in the output JSON, potentially changing the call to `this.color.toJsonObject()`.

## Contracts & pitfalls
- The `color` property must always be initialized to a valid `Color` instance upon creation.
- `fromJson` relies on the input `jsonObject` containing keys `'name'` and `'color'` in the expected structure.
- The deserialization process relies on `Color.createFromJsonData` being able to successfully parse the data provided in `jsonObject['color']`.

## Configuration
No configuration.
