# UnlitMaterial (`src/materials/unlit-material.ts`)

This file defines the `UnlitMaterial` class, which extends `ColorMaterial` to represent a simple material using a color and a main texture, supporting alpha cutoff and texture UV manipulation.

## Look here to
- How to configure the `alphaCutoff` for texture masking in the inspector?
- Where is the logic to load `mainTex` from a JSON object during deserialization?
- What are the default values for `uvScale` and `uvOffset`?
- How should the material be properly cleaned up when it is no longer needed?

## Not here
- The definition of the base `ColorMaterial` class ([./color-material.md]).
- The structure of the serialized data object ([../interfaces/json-serialized-data.md]).
- The implementation details of texture loading ([../textures/texture.md]).

## How it works
### Instantiating UnlitMaterial
1. Call `UnlitMaterial.instanciate()` to create a new instance.

### Serializing UnlitMaterial State
1. Call `toJsonObject()` on the instance.
2. This calls `super.toJsonObject()` to get base material data.
3. It then explicitly serializes `mainTex`, `uvScale`, `uvOffset`, and `alphaCutoff` into the resulting `JsonSerializedData`.

### Deserializing UnlitMaterial State
1. Call `fromJson(jsonObject)` on the instance.
2. It first calls `super.fromJson(jsonObject)`.
3. It sets `this.alphaCutoff` from `jsonObject['alphaCutoff']` or retains the current value.
4. If `jsonObject["mainTex"]` contains a `url`, it calls `Resources.for().getTexture(url)` to asynchronously load the texture into `this.mainTex`.
5. It updates `this.uvScale` and `this.uvOffset` if they exist in the JSON object.

## Changing it
### Modifying Inspector Fields
1. Update the `fields` object within the static `UnlitMaterial.inspector` property.
2. Ensure the new field definition conforms to the structure expected by `defineInspector` ([../core/inspector/inspector-spec.md]).

### Changing Texture Loading Logic
1. Modify the `fromJson` method.
2. Adjust the condition checking for `jsonObject["mainTex"]?.url` or change the resource retrieval call to `Resources.for().getTexture(...)` ([../core/resources/resources.md]).

## Contracts & pitfalls
- The `mainTex` property must be explicitly destroyed via `destroy()` if it is loaded to prevent resource leaks.
- Deserialization relies on `Resources.for().getTexture()` successfully resolving the URL provided in `jsonObject["mainTex"]`.
- `uvScale` and `uvOffset` are expected to be arrays of two numbers when deserializing from JSON.
- The `alphaCutoff` range is strictly defined between 0 and 1 in the inspector definition.

## Configuration
No configuration.
