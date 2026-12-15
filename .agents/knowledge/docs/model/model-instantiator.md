# Model Instantiator (`src/model/model-instantiator.ts`)

This file is responsible for taking raw model data from a URI and constructing a complete, runnable hierarchy of `SceneEntity` objects within a scene, including rendering and physics components.

## Look here to
- How do I instantiate a model into an existing scene using `InstantiateModelOptions`?
- Where is the logic for calculating the bounding box or convex hull collider for a model?
- How can I customize texture loading for a model by providing a custom `resolveImage` function?
- What is the process for attaching an `Animator` if the model contains animation clips?
- How are the world matrices calculated for every node in the model hierarchy?

## Not here
- The definition of the model structure itself: found in [core/model/model-data.md](/core/model/model-data.md).
- The implementation details of the rendering components: [behaviours/renderer/mesh-renderer-behaviour.ts](/behaviours/renderer/mesh-renderer-behaviour.md) and [behaviours/renderer/skinned-mesh-renderer-behaviour.ts](/behaviours/renderer/skinned-mesh-renderer-behaviour.md).
- The definition of the scene structure: [entities/scene.ts](/entities/scene.md).

## How it works
### Instantiating a Model
1. `instantiateModel` is called with a `WebGL2RenderingContext`, `modelUri`, and optional `options`.
2. `Resources.for(gl).getModel(modelUri)` fetches the `ModelData`.
3. A root `SceneEntity` is created using `SceneEntity.instanciate` with the provided name or default "Model".
4. The root entity's local scale is set based on `model.unitScale` multiplied by `options.scale` (default 1).
5. All nodes in `model.nodes` are iterated over, creating a `SceneEntity` for each using `SceneEntity.instanciate`, setting its local transform (position, rotation, scale).
6. Node parents are established by iterating through `model.nodes` and setting the parent transform based on `node.parent`.
7. Materials are created by mapping over `model.materials` and calling `createMaterial` for each, collecting results via `Promise.all`.
8. Meshes are processed: for each node, if `node.mesh` exists, a renderer is created. If `node.skin` exists, a `SkinnedMeshRendererBehaviour` is used; otherwise, a `MeshRendererBehaviour` is used.
9. The appropriate material is assigned, and the renderer is added to the node.
10. If `model.clips` exist, an `Animator` is created, its `clipUris` are populated using `modelPartUri`, and it is added to the root.
11. If `options.collider` is set and not 'none', `fitCollider` is called to generate a `ColliderBehaviour` and add it to the root.
12. The resulting `root` and all `nodes` are collected into `entities`. If `options.scene` is provided, all entities are added to it.
13. The final `InstantiatedModel` structure is returned.

### Calculating Node Matrices
1. `nodeMatrices` is called, which uses a recursive helper function `matrixOf(i)`.
2. `matrixOf(i)` checks a cache (`out[i]`). If present, it returns the cached matrix.
3. It calculates the node's local transformation matrix using `mat4.fromRotationTranslationScale` from its node data.
4. It determines the world matrix by multiplying the local matrix with the parent's world matrix (recursively calling `matrixOf(node.parent)`), or using the local matrix if it has no parent.
5. The resulting world matrix is stored in the cache and returned.

### Extracting Model Points
1. `modelPoints` first calls `nodeMatrices(model)` to get the world matrices for all nodes.
2. It iterates through `model.nodes`. If a node has a mesh, it retrieves the vertices.
3. For each vertex, it transforms the vertex from local space to world space using the corresponding node's matrix from the `matrices` array, applying the sampling `step`.
4. The transformed points are collected into the result array.

## Changing it
### Changing Collider Calculation Method
1. Modify the logic within `fitCollider` to change how `points` are generated (e.g., sampling differently or using a different geometric primitive).
2. If changing the sampling logic, ensure the `step` calculation in `fitCollider` remains robust, potentially adjusting `MAX_HULL_POINTS`.
3. If changing the output structure, update the `ColliderBehaviour` initialization within `fitCollider`.

### Modifying Material Texture Resolution
1. Update the `InstantiateModelOptions` interface to accept a new texture resolution strategy if the current `resolveImage` signature is insufficient.
2. Modify the `createMaterial` function to incorporate the new resolution logic when processing `source?.albedo`, `source?.normal`, etc.
3. Ensure that the `missing` array accumulation logic in `createMaterial` correctly handles the new resolution path.

## Contracts & pitfalls
- The `instantiateModel` function assumes that `model.nodes` and `model.meshes` indices align correctly when setting up parent/child relationships.
- `fitCollider` relies on `modelPoints` correctly transforming vertices into the root's space; if node transformations are incorrect, the collider will be wrong.
- `createMaterial` relies on `Resources.for(gl)` successfully retrieving textures via `modelPartUri` or the provided `resolveImage` function.
- The `nodeMatrices` function uses memoization (`out` array); if the model structure changes dynamically during calculation, this cache could become stale.
- `MAX_HULL_POINTS` dictates the fidelity of the convex hull; reducing this value increases performance but decreases accuracy.

## Configuration
No configuration.
