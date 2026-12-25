# MaterialAssets (`src/materials/material-assets.ts`)

This file manages the serialization and deserialization of material assets (`.mat` files), providing utilities to convert material data to and from file text, and determining the appropriate shader for a given material.

## Look here to
- How to load a material from a raw text string and URI?
- What is the process for saving a `ColorMaterial` back into a file format?
- How to determine if a material requires a 'LitShader' or 'UnlitShader'?
- How to generate a `Shader` instance based on a `ColorMaterial` and optional settings?

## Not here
- The definition of `ColorMaterial` itself: located in `./color-material`.
- The core logic for object instantiation: handled by `ObjectInstanciator` ([core/object-instanciator.md](/core/object-instanciator.md)).
- The structure of serialized data: defined in `JsonSerializedData` ([interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts)).

## How it works
### Parsing a Material File
1. Input raw `text` and `uri`.
2. Parse `text` into `JsonSerializedData`.
3. Determine `className` from `json['className']` or `json['type']`.
4. Use `ObjectInstanciator.instanciateObjectFromJsonData` to create a material instance.
5. Throw error if `className` is unknown to the engine.
6. Set `material.assetUri = uri`.
7. Call `material.fromJson(json)` to populate material properties.
8. Return the fully constructed `ColorMaterial`.

### Serializing a Material to Text
1. Input a `ColorMaterial` instance.
2. Call `material.toJsonObject()` to get the JSON object.
3. Delete the `assetUri` property from the object.
4. Return the object serialized as a formatted JSON string.

### Determining Shader Class
1. Check if the material has a `loadGraph` function.
2. If present, call `material.loadGraph()` to get a graph object.
3. If the graph mode is 'unlit', return 'GraphUnlitShader'; otherwise, return 'GraphShader'.
4. If no `loadGraph` function exists, check if `material.className` is 'LitMaterial' or if 'specularStrength' is in the material.
5. Return 'LitShader' or 'UnlitShader' based on the checks.

### Generating a Shader
1. Input `gl`, `material`, and optional `settings`.
2. Call `this.shaderClassFor(material)` to get the required shader class name.
3. Use `ObjectInstanciator.instanciateObjectFromJsonData` to create a `Shader` instance, passing `gl` and `material`.
4. Throw error if the shader class name is unknown to the engine.
5. If `settings` are provided and match the class name, deserialize the shader using `shader.fromJson(rest)`.
6. Return the constructed `Shader`.

## Changing it
### Modifying Shader Selection Logic
1. Change the conditional logic within `static async shaderClassFor` to incorporate new material properties or check different fields on `ColorMaterial`.
2. If the logic relies on `loadGraph`, ensure the `ColorMaterial` implementation supports the `loadGraph` method.

### Altering Material Serialization Output
1. Modify `static text` to include or exclude specific properties from `ColorMaterial.toJsonObject()` before stringifying.
2. Ensure any new properties added to `ColorMaterial` are handled by `material.toJsonObject()` if they should persist in the `.mat` file.

## Contracts & pitfalls
- The `ColorMaterial` instance must correctly implement `toJsonObject()` and `fromJson(json)` for serialization/deserialization to work.
- `ObjectInstanciator.instanciateObjectFromJsonData` must be able to resolve the `className` string found in the JSON data.
- When generating a shader, the `ColorMaterial` passed to `ObjectInstanciator` must be compatible with the expected arguments for the target `Shader` class.
- The `assetUri` is set during parsing but is explicitly deleted before serialization in `static text`.

## Configuration
No configuration.
