# Model Data Structures (`src/core/model/model-data.ts`)

This file defines the core data structures (`ModelData`, `ModelNode`, `ModelSkin`, etc.) used to represent imported 3D model assets, including scene hierarchy, meshes, animations, and materials.

## Look here to
- How do I access a specific mesh or skin from a loaded `ModelData` object?
- What is the structure of a `ModelNode` when reading from an FBX or glTF file?
- How should I parse a URI fragment like `asset://id#mesh/0`?
- Where is the definition for `SkinnedMeshData` located?

## Not here
- The implementation details of `MeshData` itself (see `../mesh`).
- The structure of an `AnimationClip` (see [animation/animation-clip.md](/animation/animation-clip.md)).
- The top-level asset loading mechanism (see [index.md](/index.md)).

## How it works
### Parsing a Model URI Fragment
1. Call `parseModelPartUri(uri)` with the full URI string.
2. The function checks for the '#' character.
3. It uses a regex to match the part kind (`mesh`, `skin`, `anim`, `image`) and the index (`\d+`) following the hash.
4. If a match is found, it returns an object containing the base `modelUri`, the `kind`, and the `index`; otherwise, it returns `null`.

### Constructing a Model URI Fragment
1. Call `modelPartUri(modelUri, kind, index)`.
2. The function concatenates the base `modelUri`, a '#' symbol, the `kind`, a '/', and the `index`.

## Changing it
### Extending SkinnedMeshData
1. Inherit from `MeshData` in `src/core/model/model-data.ts`.
2. Add new properties to `SkinnedMeshData` as needed.
3. Ensure any code consuming `SkinnedMeshData` correctly handles the `joints` (Uint16Array) and `weights` (Float32Array) fields.

### Adding a new ModelPartKind
1. Update the `ModelPartKind` type union in `src/core/model/model-data.ts`.
2. Update the regex in `parseModelPartUri` to recognize the new kind.
3. Update `modelPartUri` to accept and use the new kind.

## Contracts & pitfalls
- `ModelData` relies on `MeshData` for mesh definitions; ensure `MeshData` is correctly populated before accessing `ModelData.meshes`.
- `ModelNode.parent` uses `-1` for the top-level node.
- `ModelSkin.joints` must correspond to the order of joint indices used in the mesh's skinning data.
- `ModelImage.data` (Uint8Array) is used for embedded images, while `ModelImage.path` is used for external files.
- `parseModelPartUri` returns `null` if the URI fragment format is not exactly `kind/index`.

## Configuration
No configuration.
