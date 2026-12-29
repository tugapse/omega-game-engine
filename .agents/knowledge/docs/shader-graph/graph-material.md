# GraphMaterial (`src/shader-graph/graph-material.ts`)

This class extends `LitMaterial` to represent a material whose appearance is driven by a compiled shader graph, allowing it to override default material properties with graph-defined values.

## Look here to
- How do I load the compiled shader graph associated with this material instance?
- Where are the material's custom numeric values stored and retrieved?
- How should I serialize or deserialize a `GraphMaterial` instance, including its graph and textures?
- What is the difference between the graph's default values and the material's overridden values?

## Not here
- The definition of a compiled shader graph structure: found in `src/shader-graph/compiled-shader-graph.ts`.
- The base material behavior: defined in `materials/lit-material.ts`.
- The mechanism for fetching resources: handled by `core/resources/resources.ts`.

## How it works
### Loading the Graph
1. Check if `this.graph` is already set; if so, return it immediately.
2. If `this.graphUri` is empty, reject with an error indicating no shader graph is set.
3. Otherwise, initiate a promise chain using `Resources.for().getShader(this.graphUri)` to fetch the shader text.
4. The fetched text is passed to `parseCompiledShaderGraph` to create `this.graph`.
5. The promise is resolved, and `this.loading` is reset to `null`.

### Retrieving Numeric Values
1. Check if `this.values[property.name]` exists and if its length matches the required length from `property.default`.
2. If both conditions are true, return the material's own value (`own`).
3. Otherwise, return the graph's default value (`property.default as number[]`).

### Serialization (`toJsonObject`)
1. Iterate over `this.textures` to convert each texture into its JSON representation.
2. Construct the base JSON object using `super.toJsonObject()`.
3. Include `graphUri` and conditionally include `graph` if `graphUri` is set or `this.graph` is present.
4. Include `this.values` (cloned) and the collected `graphTextures`.
5. Conditionally include `cubemaps` if any are present.

### Deserialization (`fromJson`)
1. Read `graphUri` and attempt to parse `graph` from `jsonObject['graph']`.
2. Clone `values` and set `cubemaps` from the input.
3. Call `super.fromJson(jsonObject)` to handle base material properties.
4. Iterate over `graphTextures` in `jsonObject`, fetching each texture via `Resources.for().getTexture(json['url'])` and calling its `fromJson` method.

## Changing it
### Overriding default numeric values for a property
1. Modify `this.values[property.name]` to hold the desired `number[]` array.
2. Ensure the new array length matches the expected length defined in the `GraphProperty` object.

### Changing the source of the compiled graph
1. Update the `graphUri` property on the instance.
2. Call `loadGraph()` to trigger the resource fetching and parsing process.

## Contracts & pitfalls
- `loadGraph()` relies on `Resources.for().getShader(this.graphUri)` successfully returning text that `parseCompiledShaderGraph` can handle; failure results in an Error rejection.
- When deserializing, `fromJson` assumes that if `graphTextures` are present, they contain a `url` property necessary for fetching textures via `Resources.for().getTexture()`.
- `numbersOf()` strictly enforces that if `this.values` is used, its length must match the length specified in the `GraphProperty` default definition.
- `destroy()` must be called to ensure all textures held in `this.textures` are properly destroyed.

## Configuration
No configuration.
