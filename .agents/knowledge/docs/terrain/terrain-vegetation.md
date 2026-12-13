# TerrainVegetationBehaviour (`src/terrain/terrain-vegetation.ts`)

This file manages the scattering, rendering, and updating of vegetation (trees, plants) across terrain chunks, ensuring plants are rebuilt when terrain properties change.

## Look here to
- How to configure the density, cell size, or water level for vegetation scattering in `TerrainVegetationBehaviour`?
- Where is the logic to rebuild all vegetation chunks when the terrain's height or painting changes?
- How to implement the `pushOut` logic to prevent entities from clipping through tree trunks?
- What are the concrete definitions for `VegetationSpecies` and `VegetationPart`?
- How does the `TerrainVegetationBehaviour` interact with the terrain's history during strokes?

## Not here
- The definition of individual plant meshes or materials: these are defined in `treeParts` and related interfaces.
- The core scattering algorithm itself: this is handled by the external `scatter` function, which takes terrain data.
- The rendering pipeline setup for individual meshes: this is handled by `InstancedMeshRendererBehaviour` ([behaviours/renderer/instanced-mesh-renderer-behaviour.md]).
- The terrain data structure itself: this is managed by `TerrainGrid` ([./terrain-data.md]).

## How it works
### Initializing Vegetation
1. The `TerrainVegetationBehaviour` is instantiated, optionally receiving a list of `VegetationSpecies` or defaulting to `defaultTrees()`.
2. The `update` method calls `refresh()` to check for necessary updates.

### Refreshing Vegetation Chunks
1. `refresh()` checks if the behaviour is active and if `holdDuringStrokes` is true while the terrain history is open; if so, it exits early.
2. It determines the current density based on `EngineQuality.scale(this.density, 'treeDensity')`.
3. It iterates over all chunks provided by `terrain.grid.all()`.
4. For each chunk, it constructs a unique key based on terrain versions and vegetation settings (`numbers`).
5. If the chunk key has changed or the frame limit (`this.perFrame`) is reached, the old entities are dropped, and `scatter` is called to generate `ScatterItem`s using `biomeCover` for placement.
6. The resulting items are processed by `buildMeshes` to create `SceneEntity`s.
7. The chunk's data is updated in `this.chunks`.
8. A second loop cleans up any chunks that existed previously but are no longer present in the current terrain grid iteration.

### Building Meshes for a Chunk
1. `buildMeshes` groups `ScatterItem`s by a composite key derived from species, part index, and material index.
2. For each group, instance data (`Float32Array`) is packed using `packInstance` based on the item's position, scale, and turn.
3. A new `SceneEntity` is created for the chunk, parented to the terrain's entity.
4. An `InstancedMeshRendererBehaviour` is attached to this entity, configured with the grouped mesh data, a `LitShader` derived from the material, and the packed instance data.

### Pushing Out Points
1. `pushOut` takes a world point and attempts to move it away from any trunk it intersects within a given `radius`.
2. It iterates over neighboring chunks (3x3 area) and checks against the trunk radius defined in `VegetationSpecies`.
3. If movement occurs, the local coordinates are transformed back into world space using the terrain's model matrix.

## Changing it
### Adjusting Scattering Density or Water Level
1. Modify the `density` or `water` property on the `TerrainVegetationBehaviour` instance.
2. Call `rebuild()` or wait for the next `update` cycle to trigger `refresh()`.

### Changing the Default Plant Set
1. Modify the `species` property during construction, or override the default by providing a custom array to the constructor.
2. If modifying the default, update `defaultTrees()` or the `species` array passed to the constructor.

### Modifying Tree Geometry
1. Modify the `treeParts` function to alter the geometry or scaling of the trunk/crown primitives.
2. If changing the base geometry, ensure the new `MeshData` is compatible with the existing `LitMaterial` setup.

## Contracts & pitfalls
- The `TerrainVegetationBehaviour` relies on the existence of a parent entity possessing a `TerrainBehaviour` to access terrain data (`this.terrain`).
- `refresh()` relies on `terrain.grid.all()` providing a complete and consistent view of the terrain state for the current frame.
- `pushOut` assumes that the terrain's `transform.modelMatrix` is correctly set for world-to-local coordinate conversion.
- The `key` generation in `refresh()` is highly sensitive; any change in terrain versioning (`c.heightVersion`, etc.) will force a full rebuild.

## Configuration
No configuration.
