# GraphMaterial (`src/shader-graph/graph-material.ts`)

This class extends `LitMaterial` to represent a material driven by a compiled shader graph, managing the graph reference, property overrides, and texture assignments.

## Look here to
- How do I load the compiled shader graph from a file specified by `graphUri`?
- Where should I set the material's own numerical values to override the graph's defaults?
- How is the `GraphMaterial` serialized and deserialized when saving/loading a scene?
- What is the correct way to access the numerical values for a specific `GraphProperty`?

## Not here
- The definition of `GraphProperty` itself: found in `./compiled-shader-graph`.
- The core logic for loading resources: handled by `Resources` ([core/resources/resources.md]).
- The structure of serialized data: defined in `JsonSerializedData` ([interfaces/json-serialized-data.md]).
- The base material behavior: inherited from `LitMaterial` ([materials/lit-material.md]).

## How it works
### Loading the Compiled Graph
1. Check if `this.graph` is already set; if so, return it immediately.
2. If `this.graphUri` is empty, reject with an error stating no shader graph is set.
3. Otherwise, initiate a promise chain using `Resources.for().getShader(this.graphUri)` to fetch the text content.
4. The fetched text is passed to `parseCompiledShaderGraph` to create `this.graph`.
5. The promise is managed via `this.loading` to ensure only one load operation occurs concurrently.

### Serialization to JSON
1. Iterate over `this.textures` to convert each `Texture` object into its JSON representation.
2. Construct the base JSON object by calling `super.toJsonObject()`.
3. Include `graphUri` and conditionally include `graph` if `graphUri` is set or if `this.graph` is present.
4. Include a deep clone of `this.values` and the map of serialized textures (`graphTextures`).

### Deserialization from JSON
1. Read `graphUri` and attempt to parse `graph` if `jsonObject['graph']` exists.
2. Clone `this.values` from `jsonObject['values']`.
3. Call `super.fromJson(jsonObject)` to handle base material properties.
4. Initialize `this.textures` as empty.
5. Iterate through `graphTextures`; for each entry, fetch the texture using `Resources.for().getTexture(json['url'])` and then call `texture.fromJson(json)` before storing it in `this.textures`.

## Changing it
### Overriding Graph Defaults with Custom Values
1. Set the desired numerical values in `this.values` using the property name as the key.
2. Ensure the array provided matches the length expected by the corresponding `GraphProperty.default`.
3. If you need to modify the graph's default behavior, you must modify the source file that defines the `GraphProperty` structure, as this class only reads the default.

### Changing the Source Graph File
1. Update `this.graphUri` to point to the new `.shader.json` file.
2. Call `this.loadGraph()` to trigger the resource fetching and parsing.
3. If the graph is being edited in the editor preview (no file), set `this.graph` directly and ensure `this.graphUri` remains empty.

## Contracts & pitfalls
- `loadGraph()` must be called before rendering if `graphUri` is set, otherwise the graph will not be available.
- When overriding values, the length of the array in `this.values[property.name]` must match the length of `property.default` for `numbersOf()` to return the custom value.
- Textures loaded via `fromJson` rely on the presence of a `url` field in the serialized texture data to be successfully retrieved from resources.
- The `destroy()` method must be called to clean up all associated `Texture` objects held in `this.textures`.

## Configuration
No configuration.
