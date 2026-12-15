# UnlitMaterial (`src/materials/unlit-material.ts`)

This file defines the `UnlitMaterial` class, which extends `ColorMaterial` to represent a material using a base color and a primary texture, managing texture loading and serialization.

## Look here to
- How to modify the UV scaling or offset applied to the main texture in `UnlitMaterial`?
- Where is the logic to load the `mainTex` from a serialized JSON object?
- How should the `UnlitMaterial` be destroyed to release its resources?
- What are the default values for `uvScale` and `uvOffset`?

## Not here
- The base color properties are inherited from `ColorMaterial` ([./color-material.md]).
- The mechanism for resource retrieval is handled by `Resources` ([core/resources/resources.md]).
- The structure for saving/loading state is defined in `JsonSerializedData` ([interfaces/json-serialized-data.md]).

## How it works
### Instantiating UnlitMaterial
1. Call `UnlitMaterial.instanciate()` to create a new instance.

### Serializing UnlitMaterial state
1. Call `toJsonObject()` on the instance.
2. The method calls `super.toJsonObject()` to get base material data.
3. It then explicitly adds `mainTex` (via `mainTex?.toJsonObject()`), `uvScale`, and `uvOffset` to the resulting JSON object.

### Deserializing UnlitMaterial state
1. Call `fromJson(jsonObject)` on the instance.
2. It calls `super.fromJson(jsonObject)` first.
3. It checks if `jsonObject["mainTex"]?.url` exists; if so, it asynchronously fetches the texture using `Resources.for().getTexture(jsonObject["mainTex"].url)` and assigns it to `this.mainTex`.
4. It conditionally sets `uvScale` and `uvOffset` using `set()` methods if the corresponding keys exist in `jsonObject`.

## Changing it
### Modifying Texture Loading Logic
1. Modify the conditional check within `fromJson` to handle different texture loading scenarios (e.g., local path vs. URL).
2. Ensure any new loading mechanism is compatible with the `Resources.for().getTexture` contract.

### Changing Default UV Behavior
1. Update the initialization values for `uvScale` or `uvOffset` in the class declaration.
2. If the change affects serialization, ensure the `toJsonObject` method correctly captures the new default state.

## Contracts & pitfalls
- The `mainTex` property must be assigned a valid `Texture` object if `fromJson` is called and the JSON contains a texture URL.
- The `destroy()` method must be called explicitly to release the `mainTex` resource; failure to do so results in a resource leak.
- The `uvScale` and `uvOffset` properties rely on `Vector2` methods (`set`) during deserialization, so the input JSON must conform to the expected array structure for these setters.

## Configuration
No configuration.
