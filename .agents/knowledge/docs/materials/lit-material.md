# LitMaterial (`src/materials/lit-material.ts`)

This file defines the `LitMaterial` class, which extends `UnlitMaterial` to incorporate properties and logic for materials that respond to lighting, such as specular highlights and normal mapping.

## Look here to
- How do I modify the default values for `specularStrength` or `roughness`?
- Where is the logic to load `normalTex` when deserializing from `JsonSerializedData`?
- How should I ensure textures are cleaned up when a `LitMaterial` instance is destroyed?
- What is the specific implementation for creating a new `LitMaterial` instance?

## Not here
- The base behavior for materials not responding to light is in `UnlitMaterial` (inherited).
- The structure of the serialized data is defined in `JsonSerializedData` ([interfaces/json-serialized-data.md]).
- Texture loading and management are handled by `Resources` ([core/resources/resources.md]) and `Texture` ([textures/texture.md]).

## How it works
### Instantiating LitMaterial
1. Call `LitMaterial.instanciate()` to create a new instance.

### Serializing LitMaterial State
1. Call `toJsonObject()` on the instance.
2. The method calls `super.toJsonObject()` to get base properties.
3. It then merges in `specularStrength`, `roughness`, and `normalMapStrength`.
4. It conditionally serializes `normalTex` if it exists, calling `normalTex?.toJsonObject()`.

### Deserializing LitMaterial State
1. Call `fromJson(jsonObject)` on the instance.
2. It first calls `super.fromJson(jsonObject)` for base properties.
3. It checks if `jsonObject["normalTex"]` exists and has a `url`.
4. If present, it calls `Resources.for().getTexture(url)` to load the texture asynchronously.
5. It then calls `this.normalTex.fromJson(jsonObject['normalTex'])` to populate texture details.
6. Finally, it sets `this.roughness` and `this.normalMapStrength` from the input object.

### Destroying LitMaterial Resources
1. Call `destroy()` on the instance.
2. It calls `super.destroy()`.
3. If `this.normalTex` is present, it calls `this.normalTex.destroy()` to release associated resources.

## Changing it
### Adjusting Default Lighting Properties
1. Modify the initial values of `specularStrength`, `roughness`, or `normalMapStrength` directly in the class body.
2. If these defaults need to be configurable externally, they must be read from a configuration source (not present in this file).

### Modifying Texture Loading Logic on Deserialization
1. Change the condition `if(jsonObject["normalTex"]?.url)` within `fromJson` to alter when texture loading occurs.
2. If changing the loading mechanism, ensure the corresponding texture deserialization logic in `Texture` ([textures/texture.md]) remains compatible.

## Contracts & pitfalls
- The `fromJson` method relies on `Resources.for().getTexture()` successfully resolving the texture URL provided in the serialized data.
- The `destroy` method explicitly cleans up `normalTex`; if other textures (`specularTex`, `roughnessTex`, etc.) are used, they must also be explicitly destroyed in `destroy()` or the resource leak will occur.
- `normalTex` is optional (`?`), but its presence in `fromJson` triggers an asynchronous resource fetch.

## Configuration
No configuration.
