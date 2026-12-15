# ColorMaterial (`src/materials/color-material.ts`)

This file defines the `ColorMaterial` class, which represents a material characterized solely by a single `Color` property and implements serialization/deserialization logic.

## Look here to
- How to create a new instance of `ColorMaterial`?
- What structure is expected when serializing a `ColorMaterial` to JSON?
- How does `ColorMaterial` reconstruct itself from a JSON object?
- Where is the `color` property defined and what type does it hold?

## Not here
- The definition or behavior of the `Color` type: see [core/color.md](/core/color.md).
- The base serialization contract: see [core/json-serializable.ts](/core/json-serializable.md).
- The structure of the serialized data container: see [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).

## How it works
### Instantiating ColorMaterial
1. Call `ColorMaterial.instanciate()` to create a new instance.
2. The constructor calls `super("ColorMaterial")` to initialize the base class.
3. The `color` property is initialized to a new instance of `Color`.

### Serializing ColorMaterial
1. Call `toJsonObject()` on the instance.
2. The method calls `super.toJsonObject()` to get base properties.
3. It adds `name` (from `this.name`) and serializes the `color` property using `this.color.toJsonObject()`.

### Deserializing ColorMaterial
1. Call `fromJson(jsonObject)` on the instance.
2. The method calls `super.fromJson(jsonObject)` for base deserialization.
3. It sets `this.name` using `jsonObject['name']`.
4. It reconstructs the color using `Color.createFromJsonData(jsonObject['color'])` and assigns it to `this.color`.

## Changing it
### Modifying the default color
1. Change the initialization line: `public color: Color = new Color();` to instantiate a different default color.
2. Ensure any downstream logic relying on the default color handles the new state correctly.

### Changing serialization output structure
1. Modify the return object in `toJsonObject()` to include or exclude properties.
2. If a new property is added, ensure the corresponding deserialization logic in `fromJson` is updated to read it.

## Contracts & pitfalls
- The `color` property must always be initialized to a valid `Color` instance upon construction.
- `fromJson` relies on the input `jsonObject` containing keys `'name'` and `'color'` with expected types.
- The `Color.createFromJsonData` method must correctly parse the structure provided by `this.color.toJsonObject()`.

## Configuration
No configuration.
