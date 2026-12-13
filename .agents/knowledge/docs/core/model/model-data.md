# Model Data Structures (`src/core/model/model-data.ts`)

This file defines the core data structures (`ModelData`, `ModelNode`, `ModelSkin`, etc.) used to represent assets imported from 3D model files like FBX or glTF.

## Look here to
- How to parse a URI fragment like `asset://id#mesh/0` to extract the model URI, part kind, and index.
- What the structure of `ModelData` is, specifically how meshes, skins, and animations are indexed.
- What properties define a `ModelNode` (e.g., translation, rotation, scale) when it becomes an entity.
- Where to find the `unitScale` factor used to convert model file units to meters.

## Not here
- The definition of `MeshData` itself, which is inherited by `SkinnedMeshData` ([core/model/mesh.md](/core/model/mesh.md)).
- The specific implementation details of `AnimationClip` ([animation/animation-clip.md](/animation/animation-clip.md)).
- How the overall asset loading process is managed ([index.md](/index.md)).

## How it works
### Parsing a Model Part URI
1. `parseModelPartUri(uri)` is called to check if the input `uri` contains a fragment (`#`).
2. If a fragment exists, it attempts to match the pattern `(mesh|skin|anim|image)/(\d+)` against the slice after the `#`.
3. If the pattern matches, it returns an object containing the `modelUri`, the determined `kind` (`ModelPartKind`), and the `index`.
4. If no fragment or no match is found, it returns `null`.

### Constructing a Model Part URI
1. `modelPartUri(modelUri, kind, index)` is called to construct the full URI string.
2. It concatenates the provided `modelUri` with the fragment structure: `#${kind}/${index}`.

## Changing it
### Adding a new model part type (e.g., 'camera')
1. Update the `ModelPartKind` type union to include the new kind (e.g., `'camera'`).
2. Update `parseModelPartUri` to include logic to match the new part type in the regex.
3. Update `modelPartUri` to correctly format the new part type in the output string.

## Contracts & pitfalls
- `ModelNode.parent` must be -1 for top-level nodes.
- `SkinnedMeshData.weights` must sum to 1 for each vertex, as described in the class documentation.
- The `unitScale` field dictates the conversion factor from model file units to meters; incorrect values will lead to incorrect world-space scaling.
- The `ModelData` structure relies on indices (`mesh`, `skin`, `material`, etc.) pointing into the respective arrays (`meshes`, `skins`, etc.).

## Configuration
No configuration.
