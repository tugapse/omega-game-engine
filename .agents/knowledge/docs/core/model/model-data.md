# Model Data Structures (`src/core/model/model-data.ts`)

This file defines the core data structures (`ModelData`, `ModelNode`, `ModelSkin`, etc.) used to represent the complete contents of an imported 3D model file (like FBX or glTF).

## Look here to
- What structure holds all the meshes, materials, and animations from a single imported model?
- How is the hierarchy of a model defined when it is loaded from a file?
- What are the specific properties required for a skinned mesh definition?
- How are external image assets referenced within the model materials?
- What is the structure used to define the relationship between a mesh and its skinning data?

## Not here
- The specific implementation of `MeshData` or `AnimationClip` is defined elsewhere ([../mesh.md](/core/model/mesh.md), [../../animation/animation-clip.md](/animation/animation-clip.md)).
- The overall system entry points or routing logic are found in [index.md](/index.md).

## How it works
### Defining the Model Structure
1. The system reads a model file and populates a `ModelData` object.
2. `ModelData` contains arrays for `nodes` (scene hierarchy), `meshes`, `skins`, `clips`, `materials`, and `images`.
3. `ModelNode` describes a point in the scene hierarchy, referencing indices into the `meshes`, `skins`, and `materials` arrays within the `ModelData`.
4. `SkinnedMeshData` extends `MeshData` to hold specific `joints` and `weights` arrays for skinning.

### Defining Material Properties
1. A `ModelMaterial` defines rendering properties.
2. It uses optional indices (`albedo`, `normal`, etc.) to reference specific assets stored in the `ModelData.images` array.
3. It also holds scalar properties like `roughness` and `metallic` which can use defaults if omitted.

## Changing it
### Adding a new model part type
1. Define a new type alias or interface extending `ModelPartKind` in `src/core/model/model-data.ts`.
2. Update the `ModelData` interface to include a new array corresponding to the new part type.
3. Update the logic that parses the source file to populate this new array.

## Contracts & pitfalls
- `ModelNode.parent` must be -1 for the top-level node.
- Skinning weights (`SkinnedMeshData.weights`) must sum to 1 per vertex.
- Image references in `ModelMaterial` (`albedo`, etc.) are indices into `ModelData.images`.
- The `unitScale` factor dictates the conversion from file units to meters; this must be consistent across all model loading.

## Configuration
No configuration.
