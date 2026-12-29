# CompiledShaderGraph (`src/shader-graph/compiled-shader-graph.ts`)

This file defines the structure and provides parsing logic for a shader graph that has been compiled into a format readable by the engine, containing GLSL code and material properties.

## Look here to
- validate the structure of a loaded `.shader.json` asset against the expected `CompiledShaderGraph` format
- determine the expected size (number of components) for a property based on its `GraphPropertyType`
- check if a loaded graph uses a version number compatible with the current engine
- ensure that uniform names across properties and globals are unique within a single graph
- understand the difference between editor-facing properties (`GraphProperty`) and engine-set globals (`GraphGlobal`)

## Not here
- The definition of the GLSL input/output structures used in the `body` (see `glsl/graph/graph-input.glsl`).
- The runtime logic for applying the compiled graph to a mesh (see `engine.md`).

## How it works
### Parsing a Compiled Shader Graph
1. Input `data` (string or unknown) is processed: if a string, it is parsed as JSON; otherwise, it is used directly.
2. Basic structural checks are performed: ensuring the value is an object, and verifying `version` matches `COMPILED_SHADER_GRAPH_VERSION`.
3. Mode validation: `graph.mode` must be one of the defined `ShaderGraphMode` values.
4. Core content validation: `declarations` and `body` must be strings, and `properties` must be an array.
5. Optional field validation: `readsScene` must be a boolean, and `inputs` must be an array containing only valid `GraphMeshInput` types.
6. Uniform uniqueness check: `checkProperty` iterates over `graph.properties`, adding all `p.uniform` to a `Set` to detect duplicates.
7. Global validation: If `graph.globals` exists, it is validated as an array, and `checkGlobal` iterates over it, ensuring its uniforms are unique against the set created from properties.
8. Vertex stage validation: If `graph.vertex` exists, its `declarations` and `body` must be strings, and `reach` must be a non-negative finite number.
9. The validated and cast object is returned as `CompiledShaderGraph`.

## Changing it
### Changing the Shader Graph Version
1. Update `COMPILED_SHADER_GRAPH_VERSION` in `src/shader-graph/compiled-shader-graph.ts`.
2. Update the version number in all corresponding `.shader.json` assets.

### Adding a New Property Type
1. Add the new type string to the `TYPES` array in `src/shader-graph/compiled-shader-graph.ts`.
2. Update `graphPropertySize` to return the correct size for the new type.
3. Update the validation logic within `checkProperty` to correctly verify the `default` value format for the new type.

## Contracts & pitfalls
- Uniform names (`p.uniform` and `g.uniform`) must strictly adhere to the `UNIFORM_NAME` regex pattern.
- `GraphProperty` default values must match the expected size derived from `graphPropertySize(type)` (e.g., `vec3` must have an array of length 3).
- `GraphGlobal` default values must match the expected size derived from `graphPropertySize(type)`.
- The engine relies on `COMPILED_SHADER_GRAPH_VERSION` being the single source of truth for compatibility checks.
- `graph.readsScene` must be strictly boolean if present.

## Configuration
No configuration.
