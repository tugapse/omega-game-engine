# UnlitMaterial (`src/materials/unlit-material.ts`)

This file defines the `UnlitMaterial` class, which extends `ColorMaterial` to represent a simple material utilizing a color and a main texture, allowing for texture scaling and offsetting.

## Look here to
- How to serialize or deserialize an `UnlitMaterial` instance to/from JSON.
- Where to define or modify the `uvScale` or `uvOffset` properties for texture mapping.
- How to ensure the `mainTex` is properly released when the material is destroyed.
- How to instantiate an `UnlitMaterial` using the static `instanciate` method.

## Not here
- The base implementation of color mixing or rendering logic: handled by `ColorMaterial` ([./color-material.md]).
- The mechanism for fetching textures from disk/network: handled by `Resources` ([../core/resources/resources.md]).
- The structure of the serialized data itself: defined in `JsonSerializedData` ([../interfaces/json-serialized-data.md]).

## How it works
### Instantiating UnlitMaterial
1. Call `UnlitMaterial.instanciate()` to create a new instance.

### Serializing UnlitMaterial
1. Call `toJsonObject()` on the instance.
2. The method calls `super.toJsonObject()` to get base material data.
3. It then explicitly includes `mainTex` (calling its own `toJsonObject()`), `uvScale`, and `uvOffset` in the resulting `JsonSerializedData`.

### Deserializing UnlitMaterial
1. Call `fromJson(jsonObject)` on the instance.
2. It first calls `super.fromJson(jsonObject)` for base properties.
3. It checks if `jsonObject["mainTex"]` exists and has a `url`; if so, it calls `Resources.for().getTexture()` to load the texture asynchronously.
4. It conditionally updates `uvScale` and `uvOffset` using `set()` if the corresponding keys exist in `jsonObject`.

### Destroying UnlitMaterial
1. Call `destroy()`.
2. If `this.mainTex` is present, it calls `this.mainTex.destroy()` to release texture resources.

## Changing it
### Modifying Texture Mapping Parameters
1. Change the default values of `uvScale` or `uvOffset` directly on the `UnlitMaterial` class.
2. If serialization/deserialization needs to handle new default values, update `toJsonObject` and `fromJson` accordingly.

### Changing Texture Loading Behavior
1. Modify the logic inside `fromJson` to handle different texture loading mechanisms instead of relying on `Resources.for().getTexture()`.
2. Ensure the `Resources` module ([../core/resources/resources.md]) supports the new loading pattern.

## Contracts & pitfalls
- The `mainTex` property must be managed: if it is set, `destroy()` must be called to invoke `this.mainTex.destroy()`.
- `fromJson` relies on `Resources.for().getTexture()` successfully resolving the URL provided in `jsonObject["mainTex"]`.
- `uvScale` and `uvOffset` must be initialized correctly (defaulting to `(1, 1)` and `(0, 0)` respectively) for serialization to work predictably.

## Configuration
No configuration.
