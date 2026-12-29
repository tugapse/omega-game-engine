# GraphShadowShader (`src/shader-graph/graph-shadow-shader.ts`)

This file implements the `GraphShadowShader`, which renders the depth of a mesh whose vertices are manipulated by a shader graph, specifically for shadow mapping purposes.

## Look here to
- determine if a graph's mesh requires a shadow shader (i.e., if vertex movement is active).
- understand how the depth-only rendering mode is initialized and configured.
- find the entry point for creating a shadow shader instance based on graph movement.
- see how the light matrix and camera position are passed during the shadow pass setup.

## Not here
- The definition of the `GraphMaterial` itself, which is used to configure the shader.
- The logic for vertex movement calculation, which is handled by `fillGraphVertex` and `graphMovesVertices` ([src/shader-graph/graph-source.ts](/src/shader-graph/graph-source.md)).
- The structure of instancing data, which is defined in `InstanceSource` ([core/render/instancing.md](/core/render/instancing.md)).

## How it works
### Creating the Shadow Shader
1. Call `GraphShadowShader.for(gl, material, binding, defines)` to check if vertex movement is present in the graph.
2. If `graphMovesVertices(binding.graph)` is true, a new `GraphShadowShader` instance is created.
3. The constructor initializes the shader, filters out 'ALPHA_CUT' from defines, and sets `this.moves` based on the presence of `bi.time` in the vertex body.

### Rendering the Shadow Pass
1. The `begin` method is called with rendering context data (`buffers`, `world`, `light`, `skin`, `instances`).
2. The shader program is activated, and uniforms like `u_lightMatrix` and `u_worldMatrix` are set.
3. The inverse transpose matrix for normals is calculated and set using `mat3.normalFromMat4`.
4. The camera position is retrieved from `Camera.mainCamera.transform.worldPosition` and set as `u_camera_position`.
5. The graph binding is applied via `this.binding.apply(this, this.graphMaterial)`.
6. If a skin texture is provided, it is bound to texture unit 7 (`JOINT_UNIT`).
7. The vertex array is bound using data from `instances`.

## Changing it
### Modifying the vertex shader logic for shadow pass
1. Modify the `editSource` method to change how the vertex source is processed when the stage is 'vertex'.
2. Update the logic within `fillGraphVertex` ([src/shader-graph/graph-source.ts](/src/shader-graph/graph-source.md)) if the vertex transformation logic needs alteration.
3. Ensure that the `GraphMaterial` passed to the constructor supports the new vertex inputs if they are required by the graph.

### Changing the definition of vertex movement detection
1. Modify the constructor logic to change how `this.moves` is determined.
2. If the check needs to look beyond `binding.graph.vertex?.body`, update the logic in the constructor.
3. If the check needs to be more complex, update the `graphMovesVertices` function ([src/shader-graph/graph-source.ts](/src/shader-graph/graph-source.md)).

## Contracts & pitfalls
- The shader relies on `Camera.mainCamera` being correctly initialized and available when `begin` is called.
- The `JOINT_UNIT` (7) must remain consistent if the skin texture binding logic is to function correctly.
- The `version` property relies on `graphTime()` being available and correctly computed when `this.moves` is true.
- The `destroy` method explicitly resets internal buffer references to `null` for all standard mesh buffers.

## Configuration
No configuration.
