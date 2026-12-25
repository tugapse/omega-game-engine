# ModelData (`src/core/model/model-data.ts`)

This file defines the core data structures (`ModelData`, `ModelNode`, `ModelSkin`, etc.) used to represent imported 3D model assets, including geometry, hierarchy, materials, and animations.

## Look here to
- What structure holds all the components (meshes, materials, animations) of an imported model?
- How is the scene hierarchy represented after parsing a model file?
- What are the specific data types for skinning weights and joint indices?
- How are external image assets referenced within a model?
- What does the `ModelData` interface contain that is referenced by URI fragments?

## Not here
- The implementation details of `MeshData` (which `SkinnedMeshData` extends) are in [core/model/mesh.md](/core/model/mesh.md).
- The structure of animation clips is defined in [animation/animation-clip.md](/animation/animation-clip.md).
- The top-level entry point for model loading or usage is likely in [index.md](/index.md).

## How it works
### Data Structure Definition
1. The `ModelData` interface aggregates all parsed model components: `nodes` (hierarchy), `meshes`, `skins`, `clips`, `materials`, and `images`.
2. `SkinnedMeshData` extends `MeshData` to add `joints` (Uint16Array) and `weights` (Float32Array) specific to skinning.
3. `ModelNode` defines a single entity in the scene hierarchy, holding transformation data (`translation`, `rotation`, `scale`) and optional indices pointing to associated `mesh`, `skin`, or `material` data within the `ModelData`.
4. `ModelSkin` links bone indices (`joints`) to their corresponding transformation data (`inverseBindMatrices`).
5. `ModelMaterial` defines rendering properties, referencing images via indices in `ModelData.images`.
6. `ModelImage` describes an asset, which can be embedded (`data`) or referenced externally (`path`).

## Changing it
### Adding a new component type to ModelData
1. Define a new interface or class for the component (e.g., `ModelLight`).
2. Add an array property for this new component type to the `ModelData` interface.
3. Update the `ModelPartKind` union type to include the new component type name.
4. Update the model parsing logic (outside this file) to populate the new array.

## Contracts & pitfalls
- `ModelNode.parent` must be -1 for the root nodes of the scene hierarchy.
- `SkinnedMeshData.weights` must sum to 1.0 for each vertex's associated joints.
- Indices in `ModelNode` (`mesh`, `skin`, `material`) must correspond to valid indices in the respective arrays within `ModelData`.
- `ModelData` relies on `unitScale` to correctly convert file units to meters.

## Configuration
No configuration.
