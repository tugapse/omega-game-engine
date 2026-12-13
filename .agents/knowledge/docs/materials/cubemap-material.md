# CubemapMaterial (`src/materials/cubemap-material.ts`)

This file defines the `CubemapMaterial` class, which extends `ColorMaterial` to specifically handle materials that utilize a cube map texture for effects like skyboxes or reflections.

## Look here to
- How to load a `CubemapMaterial` from a JSON serialization object?
- Where is the `mainTex` property of `CubemapMaterial` defined and accessed?
- How to correctly serialize a `CubemapMaterial` instance back into JSON?
- What is the correct way to instantiate a `CubemapMaterial`?

## Not here
- The definition of `ColorMaterial` or its base serialization/instantiation logic ([./color-material.md](/src/materials/color-material.md)).
- The implementation details of resource fetching ([core/resources/resources.md](/src/core/resources/resources.md)).
- The structure of the serialized data format ([interfaces/json-serialized-data.ts](/src/interfaces/json-serialized-data.md)).
- The definition of the texture type ([textures/cubemap-texture.ts](/src/textures/cubemap-texture.ts)).

## How it works
### Deserializing CubemapMaterial
1. Call `super.fromJson(jsonObject)` to handle base material properties.
2. Check if `jsonObject["mainTex"]?.uris` exists.
3. If URIs exist, extract the six texture paths (right, left, up, bottom, front, back) from the URIs array.
4. Call `Resources.for().getCubemap({...})` using the extracted paths to asynchronously load the `CubemapTexture`.
5. Assign the resulting `CubemapTexture` to `this.mainTex`.

### Serializing CubemapMaterial
1. Call `super.toJsonObject()` to get the base material state.
2. Create a new object by spreading the base state.
3. Set the `mainTex` property to the result of calling `this.mainTex?.toJsonObject()`.

### Instantiating CubemapMaterial
1. Call the static method `CubemapMaterial.instanciate()` to create a new instance.

## Changing it
### Modifying how `mainTex` is loaded from JSON
1. Modify the logic inside `override async fromJson(jsonObject: JsonSerializedData)` in `src/materials/cubemap-material.ts`.
2. If changing the expected structure of `jsonObject["mainTex"]`, ensure the new structure is compatible with the URIs array access.
3. If changing the resource fetching mechanism, update the call to `Resources.for().getCubemap({...})` and potentially adjust the required imports from [core/resources/resources.md](/src/core/resources/resources.md).

### Changing the base material properties during serialization
1. Modify the `override toJsonObject(): JsonSerializedData` method in `src/materials/cubemap-material.ts`.
2. Ensure that `super.toJsonObject()` correctly captures all necessary base properties before overriding the `mainTex` serialization.

## Contracts & pitfalls
- The `fromJson` method currently does not deserialize properties other than `mainTex` (as noted in the code).
- The `mainTex` property must be a `CubemapTexture` instance when `toJsonObject` is called, otherwise serialization will fail or omit the texture data.
- The `fromJson` method relies on the structure of `jsonObject["mainTex"].uris` containing exactly six elements in the correct order (right, left, up, bottom, front, back).
- The `instanciate` method is the designated entry point for creating new instances.

## Configuration
No configuration.
