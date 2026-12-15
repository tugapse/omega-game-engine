# PropSet (`src/props/prop-set.ts`)

This file defines the structure and logic for reading, preparing, and managing a "baked prop"—a complete, ready-to-render asset from a binary file format.

## Look here to
- How to get the correct `PackedMeshData` for a specific variant and distance LOD.
- How to determine the correct Level of Detail (LOD) based on camera distance.
- The full asynchronous process for loading a prop, including texture generation.
- How to properly release GPU resources associated with a loaded `PropSet`.
- How to construct a `PropSet` object from raw binary data (`PropBin`).

## Not here
- The definition of the underlying binary structure: handled by `prop-bin-reader` ([./prop-bin-reader.md]).
- The implementation details of the rendering material: handled by `LitMaterial` ([../materials/lit-material.md]).
- The specific texture loading mechanism: handled by `ResourceLoader` ([../core/resources/resource-loader.md]).

## How it works
### Loading a Prop Set from Binary Data
1. `loadPropSet` receives raw `bytes` and `uri`.
2. It calls `readPropBin` to create a `PropBin`.
3. It calls `propSetFromBin` to create an initial `PropSet` containing mesh data but null textures.
4. It calls `loadPropTexture` to asynchronously load textures.
5. `loadPropTexture` calls `binTexture` for 'albedo' and 'normal' maps.
6. `binTexture` uses `ResourceLoader` to create an `ImageBitmap` from the binary data and initializes a `Texture`, setting wrap modes to `CLAMP_TO_EDGE`.
7. `loadPropSet` returns the final `PropSet` after texture loading completes or fails (in which case it warns and returns the untextured set).

### Retrieving Mesh Data
1. `propMesh` checks if `set.lods` is empty; if so, returns `null`.
2. It calculates the correct LOD array based on the `variant` using modulo arithmetic.
3. It iterates backward from `Math.min(lod, levels.length - 1)` down to 0, returning the first non-null `PackedMeshData` found (implementing LOD fallback).

### Determining LOD by Distance
1. `propLodAt` iterates through `header.lod` thresholds.
2. It returns `i + 1` if the `distance` is greater than or equal to the threshold `header.lod[i]`, otherwise it defaults to 0.

## Changing it
### Modifying LOD Fallback Logic
1. Change the loop condition in `propMesh` to alter how the nearest finer LOD is selected.
2. Ensure that any changes to the expected structure of `PackedMeshData` are reflected in `propSetFromBin` if the reading logic relies on specific mesh properties.

### Changing Texture Loading Behavior
1. Modify `binTexture` to change the `TextureWrapMode` (e.g., to `REPEAT`) for atlas textures.
2. Update `loadPropTexture` if you need to conditionally load textures based on a new property in `PropBinHeader`.

## Contracts & pitfalls
- `propMesh` relies on `set.lods` being structured as `[variants][levels]`. If `propSetFromBin` creates an empty array for a variant, `propMesh` will return `null`.
- `propLodAt` assumes `header.levels` is at least 1, otherwise the loop condition `i + 1 < header.levels` might behave unexpectedly if `header.levels` is 0.
- `loadPropTexture` uses `Promise.all` and handles texture loading failure by logging a warning and proceeding with an untextured prop.
- `disposePropSet` must be called to prevent GPU memory leaks; it iterates over all LOD arrays and calls `releaseSharedBuffers` for meshes, and calls `.destroy()` on textures.

## Configuration
No configuration.
