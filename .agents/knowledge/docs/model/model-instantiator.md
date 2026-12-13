# Model Instantiator (`src/model/model-instantiator.ts`)

This file is responsible for taking raw model data from a URI and constructing a complete, usable scene graph structure composed of `SceneEntity` objects, complete with associated rendering and physics behaviours.

## Look here to
- How to pass a custom function to resolve external texture paths during model loading?
- Where is the logic to determine if a model requires an `Animator` component?
- How to specify a custom collider type ('box' or 'convexHull') for the root entity?
- What is the process for creating materials when the model data does not specify them?
- How are the entity transforms (position, rotation, scale) applied from the model nodes?

## Not here
- The definition of the model structure itself: found in [core/model/model-data.md](/core/model/model-data.md).
- The implementation details of rendering or physics: found in [behaviours/renderer/mesh-renderer-behaviour.md](/behaviours/renderer/mesh-renderer-behaviour.md) and [physics/collider-behaviour.md](/physics/collider-behaviour.md).
- The definition of the scene graph structure: found in [entities/scene.ts](/entities/scene.md).

## How it works
### Instantiating the Model Graph
1. `instantiateModel` calls `Resources.for(gl).getModel(modelUri)` to load the raw `ModelData`.
2. A root `SceneEntity` is created using `SceneEntity.instanciate` with the provided name or default "Model".
3. The root entity's scale is set based on `model.unitScale` multiplied by `options.scale`.
4. All `model.nodes` are iterated over, and a corresponding `SceneEntity` is created for each node, setting its local transform based on `node.translation`, `node.rotation`, and `node.scale`.
5. Node parents are established by iterating through `model.nodes` and calling `setParent` on the entity transforms.
6. Materials are processed by calling `createMaterial` for all materials listed in `model.materials`, collecting them into a promise array.
7. The nodes are iterated again:
    a. If `node.mesh` is missing, the node is skipped.
    b. A renderer is chosen: `SkinnedMeshRendererBehaviour` if `node.skin` exists, otherwise `MeshRendererBehaviour`.
    c. For skinned meshes, bone IDs are mapped using `nodes[j].uuid` from the skin joints.
    d. The renderer is configured with the appropriate mesh data/URI and a `LitShader` using the resolved material.
    e. The renderer is added to the node entity using `nodes[i].addBehaviour(renderer)`.
8. If `model.clips` exist, an `Animator` is created and added to the root entity.
9. If `options.collider` is specified and not 'none', `fitCollider` is called to generate and add the appropriate `ColliderBehaviour` to the root.
10. Finally, the root and all nodes are added to `options.scene` if provided, and the `InstantiatedModel` structure is returned.

### Creating a Material
1. `createMaterial` initializes a `LitMaterial`.
2. The base color is set from `source?.color` or defaults to white.
3. Texture loading is handled by an inner async function `image`:
    a. If the texture index is provided, it attempts to retrieve it from `model.images`.
    b. If data is present, it uses `resources.getTexture`.
    c. If not, it attempts to use `options.resolveImage` with `img.path`.
    d. If `resolveImage` fails or is not provided, the path is logged as missing, and `undefined` is returned.
4. Textures for `mainTex`, `normalTex`, `specularTex`, and `emissiveTex` are loaded sequentially using the `image` function.
5. The material's roughness is hardcoded to 0.6.

## Changing it
### Changing Collider Calculation Method
1. Modify the `fitCollider` function to change the logic for calculating the bounding volume.
2. If changing the 'convexHull' sampling rate, update the `MAX_HULL_POINTS` constant.
3. Ensure that any external system relying on the collider's output (e.g., physics engine integration) is updated to handle the new collider type or data structure if the return type changes.

### Modifying Texture Resolution Logic
1. Adjust the logic within the `image` async function inside `createMaterial` to change how `resolveImage` is invoked or how missing paths are recorded.
2. If the fallback texture (`BuiltinTextures.white`) needs to change, update the call in `createMaterial`.
3. If the logging behavior for missing textures needs to change, modify the `console.warn` call.

## Contracts & pitfalls
- The `instantiateModel` function assumes that `model.nodes` array order corresponds directly to the indices used for `nodes` array access when setting parents and accessing materials/renderers.
- `modelPoints` relies on `nodeMatrices` correctly calculating the world matrix for every node based on its parent's matrix.
- `createMaterial` relies on `Resources.for(gl)` being correctly initialized with the WebGL context.
- The `fitCollider` function assumes that if `total` vertices is zero, no collider should be returned (`null`).
- The `InstantiateModelOptions.resolveImage` callback must handle the case where the path cannot be found by returning `undefined` to correctly populate `missingTextures`.

## Configuration
No configuration.
