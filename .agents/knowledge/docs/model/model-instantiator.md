# ModelInstantiator (`src/model/model-instantiator.ts`)

This file manages the process of taking raw model data (from a URI) and constructing a complete, runnable hierarchy of `SceneEntity` objects, complete with renderers, animations, and colliders, ready to be placed into a scene.

## Look here to
- How do I set up a model to be placed into a specific scene object?
- Where do I configure the root entity's name or overall scale when loading a model?
- How can I specify a custom function to resolve external texture paths referenced in the model?
- How do I attach a bounding box or convex hull collider to the root of the instantiated model?
- What is the flow for creating materials, especially when textures might be missing?

## Not here
- The definition of a model's structure: found in [core/model/model-data.md](/core/model/model-data.md).
- The specific logic for rendering a mesh: found in [behaviours/renderer/mesh-renderer-behaviour.md](/behaviours/renderer/mesh-renderer-behaviour.md) and [behaviours/renderer/skinned-mesh-renderer-behaviour.md](/behaviours/renderer/skinned-mesh-renderer-behaviour.md).
- The logic for calculating the convex hull points: found within the private `points` method, which relies on [core/model/model-data.md](/core/model/model-data.md).

## How it works
### Instantiating a Model
1. `ModelInstantiator.instantiate` is called, first obtaining `Resources` for the given `gl` context and loading `ModelData` from `modelUri`.
2. A root `SceneEntity` is created using `SceneEntity.instanciate` based on options.
3. The root entity's transform is scaled by `model.unitScale` multiplied by `options.scale` (defaulting to 1).
4. All model nodes are mapped to `SceneEntity` instances, and their local transformations (position, rotation, scale) are set based on `node.translation`, `node.rotation`, and `node.scale`.
5. Node parents are established by iterating through `model.nodes` and setting the parent transform on each node entity.
6. All materials are created concurrently by calling `ModelInstantiator.createMaterial` for every material in `model.materials`.
7. The code iterates over `model.nodes`: if a node has a mesh, a renderer is created; if `node.skin` exists, a `SkinnedMeshRendererBehaviour` is used; otherwise, a `MeshRendererBehaviour` is used.
8. The appropriate material is assigned, and the renderer is added to the node entity.
9. If `model.clips` exist, an `Animator` is created and added to the root entity.
10. If `options.collider` is set and not `'none'`, `ModelInstantiator.fitCollider` is called to generate and add a `ColliderBehaviour` to the root.
11. Finally, the root and all nodes are collected into `entities`, and if `options.scene` is provided, all entities are added to it.

### Calculating Collider Points
1. `ModelInstantiator.fitCollider` first checks if any geometry exists in the model.
2. If `kind` is `'convexHull'`, it calls `ModelInstantiator.points` to sample vertices.
3. If `kind` is `'box'`, it calls `ModelInstantiator.points` to sample vertices.
4. The sampled points are used to calculate the min/max bounds (for box) or passed directly to `ColliderBehaviour` (for convexHull).

### Extracting Model Points
1. `ModelInstantiator.points` first calls `ModelInstantiator.nodeMatrices` to get the world matrix for every node.
2. It then iterates through `model.nodes`, and for each node with a mesh, it samples vertices based on the `step` parameter.
3. Each sampled vertex is transformed into the root's space using the node's world matrix via `vec3.transformMat4`.

## Changing it
### Changing the default collider calculation method
1. Modify `ModelInstantiator.fitCollider` to change the logic used when `kind` is `'box'` (e.g., switching from bounding box to a different primitive).
2. If the change affects how points are sampled, update the sampling logic within `ModelInstantiator.points` or the `step` default.

### Adding support for a new collider type
1. Update `ModelColliderKind` type definition to include the new type.
2. Modify `ModelInstantiator.fitCollider` to include a new conditional branch for the new `kind`.
3. Update the `ColliderBehaviour` constructor call within `fitCollider` to accept the new type.

### Modifying material texture resolution fallback
1. In `ModelInstantiator.createMaterial`, adjust the logic within the `image` async function to change how `missing` textures are recorded or how the fallback texture is chosen when `resolveImage` returns undefined.

## Contracts & pitfalls
- The model's unit scale (`model.unitScale`) is multiplied by the user-provided `options.scale` to determine the final scale applied to the root entity.
- The `InstantiatedModel` structure assumes that all entities are created in parent order, which is critical for correct hierarchy setup.
- `ModelInstantiator.createMaterial` relies on `Resources.for(gl)` to correctly load textures; if `gl` context is invalid, texture loading will fail.
- When creating a `MeshRendererBehaviour`, the mesh data is stored as a reference (`renderer.meshUri`) to the model file, not as embedded vertex data.
- `ModelInstantiator.fitCollider` relies on `model.nodes` containing geometry (`node.mesh !== undefined`) to return a non-null collider.

## Configuration
No configuration.
