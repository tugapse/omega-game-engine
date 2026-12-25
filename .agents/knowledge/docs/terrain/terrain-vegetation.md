# TerrainVegetationBehaviour (`src/terrain/terrain-vegetation.ts`)

This file manages the scattering, rendering, and lifecycle of vegetation (trees, plants) across terrain chunks, integrating with terrain data and rendering systems.

## Look here to
- How to force a complete recalculation of all scattered vegetation instances across all chunks?
- Where should I modify the parameters controlling plant density, cell size, or water level?
- How do I implement custom logic for how a world point interacts with tree trunks (e.g., for collision)?
- What determines which set of species is used: custom ones or the built-in trees?
- How do I adjust the visual representation of distant vegetation (impostors)?

## Not here
- The definition of a single plant mesh or its material properties: defined in `VegetationPart` interface and related files.
- The core logic for terrain height or painting changes: handled by `TerrainBehaviour` ([terrain/terrain-vegetation.ts]).
- The specific data structure for a single scattered item: defined in `./terrain-scatter.ts`.
- The implementation of the rendering pipeline for instanced meshes: handled by `core/render/instancing.ts`.

## How it works
### Initializing Vegetation
1. The `TerrainVegetationBehaviour` is instantiated, receiving a `WebGL2RenderingContext` (`gl`).
2. It initializes a `PropLibrary` and sets default scattering parameters (`seed`, `density`, `cell`, etc.).
3. The `constructor` sets the initial species, defaulting to `BuiltinTrees.species()` if none are provided.

### Updating and Rebuilding Chunks
1. The `update(elapsed)` method calls `refresh()`.
2. `refresh(limit)` checks if the behaviour is active and if `holdDuringStrokes` is true and the terrain is open.
3. It creates or retrieves a `PlantField` instance.
4. It calculates a unique `numbers` key based on current settings (`seed`, `density`, `cell`, `speciesVersion`, etc.).
5. It iterates over all chunks in `terrain.grid.all()`:
    a. It constructs a composite key for the chunk based on terrain versions and the current vegetation parameters.
    b. If the chunk's key does not match the current state or the build limit is reached, it calls `TerrainScatter.place` to generate `items`.
    c. It then calls `field.set(id, PlantCells.cut(this.pack(items)))` to register the instances with the field.
6. It cleans up chunks present in the old map but missing in the current terrain iteration.
7. Finally, `field.settle()` is called to finalize the rendering updates.

### Calculating Plant Instances (`pack`)
1. The `pack` method first checks if the `looksKey` has changed (based on species version, wind, etc.); if so, it clears and increments the `generation`.
2. It iterates through the `ScatterItem`s for a chunk.
3. If the species has a `prop` defined, it uses `Instancing.pack` with prop-specific data retrieved from the `PropLibrary`.
4. If the species is composed of parts, it iterates over `s.parts`, generating a `PlantGroup` for each part using `partLook`.
5. The resulting `PackedPlant` array is returned.

### Collision Checking (`pushOut`)
1. `pushOut` first retrieves the local coordinates of the input `point` relative to the terrain.
2. It iterates over a 3x3x3 neighborhood of chunks around the point.
3. For each item in those chunks, it checks if the point falls within the exclusion radius (`trunk`) of the plant.
4. If a collision is detected, the local coordinates are adjusted to move the point outside the trunk's radius.
5. If movement occurs, the local coordinates are transformed back into world coordinates using the terrain's model matrix.

## Changing it
### Modifying Scattering Parameters
1. Change the desired density, cell size, or water level by adjusting `density`, `cell`, or `water` properties on the instance.
2. If the change requires a full recalculation, call `rebuild()` or ensure the terrain state changes trigger a refresh.
3. If using custom species, ensure the `VegetationSpecies` interface is correctly populated with `height`, `radius`, and `parts`.

### Switching from Species to Baked Props
1. To use baked props instead of scattered species, populate the `entries` array with enabled `TerrainPropEntry` objects.
2. Ensure the `PropLibrary` is correctly initialized and contains the necessary assets referenced in `e.asset`.
3. The `resolveSpecies` method handles the transition; if entries are enabled, it uses them, otherwise, it falls back to `this.species`.

### Changing Shadow Rendering Behavior
1. To enable/disable shadows, modify the `castShadows` property.
2. To link this to engine quality settings, call `applyTerrainQuality(q)` when the quality preset `q` is available, which updates `this.castShadows`.

## Contracts & pitfalls
- The `refresh()` method relies on the existence of a `TerrainBehaviour` instance on the parent entity (`this.terrain`).
- The `pushOut` method assumes the terrain has a valid `transform` and `settings` object to perform local/world coordinate conversions.
- The `pack` method relies on `this.library` being fully populated and versioned correctly; changes to prop assets must update the library version.
- The `looksKey` generation is sensitive to `this.generation`, which increments when rendering parameters change, forcing a re-pack.
- The `itemsOf` method returns an empty array if the chunk key is not found in `this.chunks`, which is the expected fallback behavior.

## Configuration
No configuration.
