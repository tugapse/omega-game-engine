# ModelInstantiator (`src/model/model-instantiator.ts`)

This file is responsible for taking raw model data from a URI and constructing a complete, runnable hierarchy of `SceneEntity` objects, complete with renderers, materials, and optional physics/animation components, within a scene context.

## Look here to
- How do I instantiate a model into an existing scene instance?
- Where is the logic to calculate the bounding box or convex hull for a model?
- How can I customize texture loading for external COLLADA files during instantiation?
- What is the flow for creating materials from model data, including handling missing textures?
- How are the transformation matrices calculated for all nodes in the model hierarchy?

## Not here
- The definition of `ModelData` structure: found in [core/model/model-data.md](/core/model/model-data.md).
- The specific implementation details of `Animator`: found in [animation/animator.md](/animation/animator.md).
- The rendering logic of individual meshes: found in [behaviours/renderer/mesh-renderer-behaviour.md](/behaviours/renderer/mesh-renderer-behaviour.md) and [behaviours/renderer/skinned-mesh-renderer-behaviour.md](/behaviours/renderer/skinned-mesh-renderer-behaviour.md).
- The definition of `SceneEntity`: found in [entities/entity.md](/entities/entity.md).

## How it works
### Instantiating a Model
1. `ModelInstantiator.instantiate` is called, obtaining `Resources` via `Resources.for(gl)` and loading `ModelData` using `resources.getModel(modelUri)`.
2. A root `SceneEntity` is created using `SceneEntity.instanciate`.
3. The root's scale is set based on `model.unitScale` multiplied by `options.scale` (defaulting to 1).
4. All model nodes are iterated over; for each, a `SceneEntity` is created, its transform is set with node translation/rotation/scale, and its parent is linked to the correct node or the root.
5. Materials are processed by calling `Promise.all` over `model.materials.map` to create `LitMaterial` instances via `ModelInstantiator.createMaterial`.
6. Nodes are iterated again: if a node has a mesh, a renderer (`MeshRendererBehaviour` or `SkinnedMeshRendererBehaviour`) is created based on whether `node.skin` exists.
7. The renderer is configured with the appropriate mesh/skin data and a `LitShader` using the resolved material.
8. If animation clips exist, an `Animator` is created and added to the root entity.
9. If `options.collider` is specified and not 'none', `ModelInstantiator.fitCollider` is called to generate and add a `ColliderBehaviour`.
10. The resulting entities are added to `options.scene` if provided, and the `InstantiatedModel` structure is returned.

### Calculating Collider Points
1. `ModelInstantiator.fitCollider` sums up vertex counts across all nodes to check if a collider is necessary.
2. If 'convexHull' is requested, `ModelInstantiator.points` is called, which first computes all node matrices via `ModelInstantiator.nodeMatrices`.
3. `ModelInstantiator.points` iterates nodes, transforms vertices using the node's matrix, and samples them based on the step size.
4. If 'box' is requested, `ModelInstantiator.points` is called to get all points, and then min/max bounds are calculated across these points to define the box extents.

### Creating a Material
1. `ModelInstantiator.createMaterial` initializes a `LitMaterial` and sets its name and base color from `source`.
2. For each texture slot (albedo, normal, specular, emissive), an asynchronous `image` helper function is used.
3. The `image` function first checks if the texture is stored directly in `model.images`. If not, it attempts to use `resolveImage` with the path from `img.path`.
4. If `resolveImage` fails or is not provided, the path is added to the `missing` array.
5. The resolved texture URI is used to fetch the texture from `Resources.for(gl)`.
6. The resulting texture is assigned to the material property (e.g., `material.mainTex`).
7. If an albedo texture is found, `AlphaCutout.cutoffFor` is called to configure the alpha cutoff.

## Changing it
### Modifying Collider Calculation Strategy
1. Adjust `MAX_HULL_POINTS` constant if the sampling density needs to change.
2. Modify the logic inside `ModelInstantiator.fitCollider` to use a different bounding volume calculation instead of box/convexHull.
3. Ensure that `ModelInstantiator.points` correctly handles the transformation matrices derived from `ModelInstantiator.nodeMatrices` if the coordinate system assumptions change.

### Changing Material Texture Loading Fallback
1. Modify the `image` helper inside `ModelInstantiator.createMaterial` to change how missing textures are handled (e.g., loading a default texture instead of warning).
2. If the fallback texture logic changes, ensure `BuiltinTextures.white` is still accessible via `Resources.for(gl)`.

## Contracts & pitfalls
- The model's unit scale (`model.unitScale`) is applied globally to the root entity's scale before individual node scales are applied.
- `ModelInstantiator.nodeMatrices` relies on the parent index (`node.parent`) being valid and correctly pointing to an already processed node in the `model.nodes` array.
- `ModelInstantiator.points` assumes that the transformation matrices calculated by `nodeMatrices` correctly represent the node's world transformation relative to the root.
- If `options.resolveImage` is not provided, any external texture path found in `ModelImage` will be logged as missing and not loaded.

## Configuration
No configuration.
