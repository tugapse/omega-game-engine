# PropSet (`src/props/prop-set.ts`)

This file defines the `PropSet` interface, which represents a fully loaded and ready-to-render baked prop, and the `PropSets` class, which handles the loading, manipulation, and disposal of these prop assets.

## Look here to
- How to retrieve a specific mesh for a prop variant and level of detail using `PropSets.mesh`.
- What the required structure of a loaded prop (`PropSet`) looks like after parsing a `.prop.bin` file.
- How to load the texture atlases (albedo and normal) for a prop using `PropSets.loadTexture`.
- How to fully load a prop from raw bytes using `PropSets.load`.
- How to correctly release GPU resources associated with a loaded prop using `PropSets.dispose`.

## Not here
- The definition of the raw binary file structure: this is handled by `PropBinFile` in `./prop-bin-reader`.
- The specific implementation details of the `LitMaterial` properties: see [materials/lit-material.md].
- The logic for generating impostors: this is handled by `PropImpostor` (see `./impostor/impostor-baker`).
- The core mesh data structure: see [core/packed-mesh.md].

## How it works
### Loading a Prop from Binary Data
1. `PropSets.load` takes raw bytes and a URI.
2. It calls `PropBinFile.read` to parse the bytes into a `PropBin`.
3. It calls `PropSets.fromBin` to create a base `PropSet` containing meshes and material, but with null textures.
4. It attempts to call `PropSets.loadTexture` on the resulting set.
5. `PropSets.loadTexture` uses `PropSets.binTexture` twice (once for 'albedo', once for 'normal') to asynchronously load textures via `ResourceLoader`.
6. If texture loading fails, a warning is logged, and the prop is returned untextured.

### Retrieving a Mesh
1. `PropSets.mesh` is called with a `PropSet`, variant, and LOD.
2. It calculates the correct LOD array based on the variant index using modulo arithmetic.
3. It iterates backward from `Math.min(lod, levels.length - 1)` down to 0, returning the first non-null `PackedMeshData` found.

### Determining LOD from Distance
1. `PropSets.lodAt` iterates through `header.lod` and `header.levels` to find the appropriate LOD index based on the input `distance`.

## Changing it
### Modifying Mesh Fallback Logic
1. Change the loop condition in `PropSets.mesh` to alter how LODs are selected (e.g., changing the iteration direction or the fallback condition).
2. No other files must change, as this logic is self-contained within `PropSets.mesh`.

### Altering Texture Loading Behavior
1. Modify the `Promise.all` structure within `PropSets.loadTexture` to change how albedo and normal maps are loaded concurrently or sequentially.
2. If changing the failure handling, ensure the `console.warn` in `PropSets.load` is updated or removed.

## Contracts & pitfalls
- Mesh fallback in `PropSets.mesh` relies on the LODs array being structured such that finer LODs appear earlier in the array (index 0 being the finest).
- `PropSets.lodAt` assumes `header.lod` and `header.levels` are correctly populated in the `PropBinHeader`.
- Resource disposal in `PropSets.dispose` relies on `set.impostor` being correctly structured to contain its own texture references.
- `PropSets.binTexture` enforces `TextureWrapMode.CLAMP_TO_EDGE` for atlas textures; changing this requires updating the texture loading contract.

## Configuration
No configuration.
