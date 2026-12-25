# CompiledShaderGraph (`src/shader-graph/compiled-shader-graph.ts`)

This file defines the structure and provides parsing logic for assets that represent a shader graph after it has been compiled into GLSL and property definitions for engine consumption.

## Look here to
- validate the structure of a loaded `.shader.json` asset against the expected `CompiledShaderGraph` format
- determine the size (in components) of a property based on its `GraphPropertyType`
- check if a compiled shader graph asset adheres to the required version and mode constraints
- ensure that uniform names are unique across properties and globals within a single graph

## Not here
- The editor logic for creating or modifying the graph structure (nodes/wires)
- The definition of `GraphInput` and `GraphOutput` structures, which are referenced in the `body` string
- The engine's runtime loading mechanism, which consumes the parsed `CompiledShaderGraph`

## How it works
### Parsing a Compiled Shader Graph
1. Input `data` (string or unknown) is converted to a JavaScript object (`value`).
2. The function checks if `value` is an object and if its `version` matches `COMPILED_SHADER_GRAPH_VERSION`.
3. It validates `mode` against the allowed `ShaderGraphMode` values (`lit` or `unlit`).
4. It verifies that `declarations` and `body` are strings and that `properties` is an array.
5. It iterates through `graph.properties`, calling `checkProperty` to validate types and ensure uniform uniqueness.
6. If `graph.globals` exists, it iterates through them, calling `checkGlobal` to validate types and ensure uniform uniqueness against properties.
7. If `graph.vertex` exists, it validates its structure and ensures `reach` is a non-negative finite number.
8. The validated and cast object is returned as `CompiledShaderGraph`.

### Checking Property Validity
1. `checkProperty` verifies the property name and that its `uniform` matches the `UNIFORM_NAME` regex.
2. It checks for uniform duplication across all properties and globals.
3. It validates the `type` against the defined `TYPES`.
4. It confirms that the `default` value matches the expected structure for its `type` (e.g., array length for vectors, string for textures).

## Changing it
### Modifying the Shader Graph Version
1. Update the `COMPILED_SHADER_GRAPH_VERSION` constant.
2. Update the parsing logic in `parseCompiledShaderGraph` to handle the new version structure if necessary.
3. Update any consuming code that relies on this version check.

### Adding a new GraphPropertyType
1. Add the new type string to the `GraphPropertyType` union.
2. Add the new type to the `TYPES` array.
3. Update `graphPropertySize` to return the correct component count for the new type.
4. Update `checkProperty` to include validation logic for the new type's `default` value structure.

## Contracts & pitfalls
- The `uniform` string in `GraphProperty` and `GraphGlobal` must conform strictly to the `UNIFORM_NAME` regex.
- Uniform names must be unique across all properties and globals within a single `CompiledShaderGraph`.
- `GraphProperty` defaults must match the size dictated by `graphPropertySize(type)` (e.g., a `vec3` must have a default array of length 3).
- `readsScene` must strictly be a boolean if present.
- The `vertex.reach` must be a finite number greater than or equal to zero.

## Configuration
No configuration.
