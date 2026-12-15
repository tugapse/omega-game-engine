# TerrainVegetationBehaviour (`src/terrain/terrain-vegetation.ts`)

This file manages the scattering, rendering, and dynamic updating of vegetation (trees and props) across terrain chunks based on terrain data and configuration.

## Look here to
- How to change the density or cell size of scattered vegetation?
- Where is the logic to rebuild chunks when terrain heights or painting change?
- How can I modify the default pine or broadleaf tree geometry?
- What controls the distance-based Level of Detail (LOD) for props?
- How do I implement custom vegetation species instead of using defaults?
- Where is the logic to prevent characters from walking through tree trunks?

## Not here
- The definition of a single plant mesh part: defined in `VegetationPart` interface and related functions.
- The specific geometry for built-in trees: defined in `treeParts` and `defaultTrees`.
- The core scattering algorithm: handled by `scatter` from `./terrain-scatter`.
- The structure of the terrain grid itself: defined in `TerrainGrid` from `./terrain-data`.

## How it works
### Initializing Vegetation
1. The `TerrainVegetationBehaviour` is instantiated, defaulting to `defaultTrees()` if no `species` array is provided.
2. The `PropLibrary` is initialized using the provided `gl` context.
3. The `update` method calls `refresh()`, which checks if the terrain and scene are available and if `holdDuringStrokes` is true while the terrain is open.
4. `refresh()` calculates the `density` based on `EngineQuality.scale` and resolves the active species using `resolveSpecies()`.
5. It iterates over all chunks in `terrain.grid.all()`, checking if the chunk's key matches the current state.
6. If the chunk needs rebuilding, old entities are dropped, `scatter` is called to get `ScatterItem`s, and `buildMeshes` creates the visual representations.
7. `refreshLods` is called to update prop LODs based on chunk distance.

### Building Meshes for a Chunk
1. `buildMeshes` iterates through `ScatterItem`s, separating them into groups based on whether they use a baked prop (`s.prop`) or defined parts (`s.parts`).
2. For parts, it groups items by mesh/material and creates an `InstancedMeshRendererBehaviour` for the group, packing instance data via `packInstance`.
3. For props, it groups items and uses `makePropDraw` to create a draw object, which is then registered with `setPropLod`.
4. The resulting `SceneEntity`s are added to the scene.

### Handling Player Collision
1. The `pushOut` method is called to check a world point against all scattered items in neighboring chunks.
2. It checks if the point is within the exclusion radius defined by the species' trunk size.
3. If collision is detected, the local point is adjusted along the vector connecting the point to the trunk center, and the world point is updated if movement occurred.

## Changing it
### Modifying Default Tree Appearance
1. Modify the `treeParts` function to change the geometry or scaling of the trunk/crown for 'pine' or 'broadleaf'.
2. If changing the material, update the `plainMaterial` call within `treeParts` or `defaultTrees`.
3. If changing the species definition, modify the `defaultTrees` function to alter `height`, `radius`, or `trunk` values.

### Implementing Custom Prop-Based Vegetation
1. Define a new `VegetationSpecies` structure that uses a `prop` string instead of `parts`.
2. Ensure the prop asset referenced in the `prop` string exists in the `PropLibrary`.
3. Update `resolveSpecies` to correctly map the custom species rules (`weight`, `heights`, etc.) onto the base structure.

### Changing Chunk Update Frequency
1. Modify the `perFrame` property within `TerrainVegetationBehaviour` to control how many chunks are rebuilt per frame.
2. If `holdDuringStrokes` is set to `false`, the rebuild logic in `refresh` will execute even during active terrain strokes.

## Contracts & pitfalls
- The `TerrainVegetationBehaviour` relies on `this.terrain` being available and having a valid `TerrainBehaviour` instance to function correctly.
- The `refresh` method's rebuild logic is gated by `holdDuringStrokes` and `terrain.history.isOpen`.
- `pushOut` assumes the terrain's `toLocal` and `transform.modelMatrix` are correctly configured for world-to-local coordinate conversion.
- The `libraryKey` generation relies on a stable JSON stringification of `this.entries` and the `this.library.version` to ensure correct state comparison for chunk caching.

## Configuration
No configuration.
