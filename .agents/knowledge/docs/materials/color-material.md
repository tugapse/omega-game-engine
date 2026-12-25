# ColorMaterial (`src/materials/color-material.ts`)

This file defines `ColorMaterial`, a concrete material implementation that holds a single color property and supports serialization/deserialization via JSON.

## Look here to
- How to expose the `ColorMaterial` properties in the editor inspector?
- What is the correct way to instantiate a `ColorMaterial` instance?
- How does `ColorMaterial` handle serialization when it has an `assetUri`?
- Where is the logic to reconstruct the `Color` object from serialized data?

## Not here
- The definition of the `Color` type: see [core/color.md](/core/color.md).
- The structure of the JSON data used for serialization: see [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).
- The definition of the inspector specification structure: see [core/inspector/inspector-spec.ts](/core/inspector/inspector-spec.md).
- The base class implementation for serialization: see [core/json-serializable.ts](/core/json-serializable.ts).

## How it works
### Instantiating ColorMaterial
1. Call `ColorMaterial.instanciate()` to create a new instance.
2. The constructor calls `super("ColorMaterial")` to initialize the base class.
3. The instance is initialized with a default `Color` object and an empty `assetUri`.

### Serializing ColorMaterial
1. Call `toJsonObject()` on the instance.
2. The method calls `super.toJsonObject()` to get base properties.
3. It merges in `name`, the serialized form of `this.color` (via `this.color.toJsonObject()`), and conditionally includes `assetUri` if it is not an empty string.

### Deserializing ColorMaterial
1. Call `fromJson(jsonObject)` on the instance.
2. The method calls `super.fromJson(jsonObject)` to handle base properties.
3. It sets `this.assetUri` from `jsonObject['assetUri']` (using the existing value as a fallback).
4. It sets `this.name` from `jsonObject['name']`.
5. It reconstructs `this.color` by calling `Color.createFromJsonData(jsonObject['color'])`.

## Changing it
### Modifying the Editor Inspector Fields
1. Update the `fields` object within the static `inspector` property.
2. Adjust `header`, `order`, or `label` for existing fields, or add new fields.
3. Ensure any new fields are correctly typed and handled by the underlying inspector system.

### Changing Serialization Logic
1. Modify the `toJsonObject()` method to include or exclude specific properties from the output JSON.
2. If a new property is added, ensure the corresponding deserialization logic is added to `fromJson()` to handle the input.

## Contracts & pitfalls
- The `color` property must always be initialized to a new `Color()` instance upon construction.
- `fromJson` relies on `jsonObject['color']` containing valid data that `Color.createFromJsonData` can process.
- If `assetUri` is empty (`''`), it should not appear in the serialized JSON output from `toJsonObject()`.
- The `name` property must be set correctly during deserialization via `fromJson`.

## Configuration
No configuration.
