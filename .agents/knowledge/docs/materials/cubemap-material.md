# CubemapMaterial (`src/materials/cubemap-material.ts`)

This file defines `CubemapMaterial`, a material type that utilizes a `CubemapTexture` for rendering purposes like skyboxes or reflections, extending `ColorMaterial`.

## Look here to
- How do I load a `CubemapMaterial` from a saved JSON state?
- Where is the logic for loading the six faces of a cubemap texture from URIs?
- How should I serialize a `CubemapMaterial` instance into JSON?
- What is the base class for this material, `ColorMaterial`?

## Not here
- The definition of `CubemapTexture` itself: see [textures/cubemap-texture.md](/textures/cubemap-texture.md).
- The core resource fetching mechanism: see [core/resources/resources.md](/core/resources/resources.md).
- The structure of the serialized data: see [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).

## How it works
### Deserializing CubemapMaterial
1. Call `super.fromJson(jsonObject)` to handle base material properties.
2. Check if `jsonObject["mainTex"]?.uris` exists.
3. If URIs exist, extract the six face URIs (right, left, up, bottom, front, back) from the array.
4. Call `Resources.for().getCubemap({...})` using the extracted URIs to asynchronously obtain a `CubemapTexture`.
5. Assign the resulting `CubemapTexture` to `this.mainTex`.

### Serializing CubemapMaterial
1. Call `super.toJsonObject()` to get the base material properties.
2. Construct the final JSON object, including `mainTex: this.mainTex?.toJsonObject()`.

## Changing it
### Modifying Cubemap Loading Logic
1. Modify the logic within `fromJson` to handle cases where `jsonObject["mainTex"]?.uris` is present but incomplete.
2. Ensure the indexing logic for the six faces (right: keys[0], left: keys[1], etc.) matches the expected order in the source data.
3. Verify that `Resources.for().getCubemap` is called with the correct arguments structure.

## Contracts & pitfalls
- The `fromJson` method assumes that if `jsonObject["mainTex"]?.uris` exists, it contains at least six elements corresponding to the six faces of the cubemap.
- The `mainTex` property must be initialized before `toJsonObject` is called if it is expected to be present in the output.
- The `fromJson` implementation currently does not deserialize other properties within the `mainTex` object, only the URIs.

## Configuration
No configuration.
