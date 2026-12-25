# Graph Source Utilities (`src/shader-graph/graph-source.ts`)

This file provides utility functions for embedding a compiled shader graph into GLSL templates, managing texture unit assignments, and generating vertex shader stages.

## Look here to
- How to inject a compiled graph's declarations and body into a shader template?
- What are the available texture units for graph textures?
- How to generate the GLSL code for the graph's vertex offset stage?
- Where is the base GLSL source for graph input defined?
- How to modify a vertex shader to include the graph's vertex stage?

## Not here
- The definition of `CompiledShaderGraph` or `GraphProperty` structures.
- The list of all available shader sources, which is in [shaders/shader-sources.ts](/shaders/shader-sources.md).
- The definition of the embedded shaders, found in [shaders/embedded-shaders.ts](/shaders/embedded-shaders.md).

## How it works
### Filling a Graph Template
1. Call `fillGraphTemplate(template, graph)` with the base shader template and the compiled graph.
2. The function replaces the `@GRAPH_DECLARATIONS` marker with `graph.declarations`.
3. The function replaces the `@GRAPH_BODY` marker with `graph.body`.

### Generating Vertex Source
1. Call `graphVertexSource(graph)` to generate the vertex stage GLSL.
2. This function constructs a string containing a `GraphInput` struct definition, boilerplate code, and inserts `graph.vertex?.declarations` and `graph.vertex?.body` if they exist.
3. The resulting code defines `graphVertexOffset` which calculates an offset based on input parameters.

### Filling Vertex Shader
1. Call `fillGraphVertex(source, graph)` to modify an existing vertex shader source.
2. If `graph.vertex` is null/undefined, the original `source` is returned immediately.
3. Otherwise, the function prepends `#define GRAPH_VERTEX` to the source and appends the output of `graphVertexSource(graph)` to the end of the source.

### Mapping Texture Units
1. Call `graphTextureUnits(properties)` with the graph's properties.
2. The function filters properties to find only those where `p.type === 'texture'`.
3. It checks if the count of textures exceeds `GRAPH_TEXTURE_UNITS.length`, throwing an error if it does.
4. It returns a `Map` associating each texture's uniform name with its assigned unit from `GRAPH_TEXTURE_UNITS`.

## Changing it
### Changing the available texture units
1. Modify the `GRAPH_TEXTURE_UNITS` array in `src/shader-graph/graph-source.ts`.
2. If the change affects how textures are bound, ensure that any consuming code (e.g., in the rendering pipeline) is aware of the new unit assignments.

### Modifying the vertex offset logic
1. Edit the `graphVertexOffset` function within `graphVertexSource` in `src/shader-graph/graph-source.ts`.
2. If the logic relies on external uniforms (like `u_cameraPosition` or `u_time`), ensure those uniforms are correctly provided by the caller (e.g., in `engine.ts` or related rendering logic).

## Contracts & pitfalls
- `fillGraphTemplate` assumes the input `template` contains the exact markers `@GRAPH_DECLARATIONS` and `@GRAPH_BODY`.
- `graphTextureUnits` strictly enforces that the number of texture properties does not exceed the fixed size of `GRAPH_TEXTURE_UNITS`.
- `fillGraphVertex` relies on the input `source` having a newline character (`\n`) at the very beginning to correctly slice the code for appending the vertex stage.
- The `graphVertexSource` function assumes the existence of `u_cameraPosition` and `u_time` uniforms if the `#ifndef FADE` block is active.

## Configuration
No configuration.
