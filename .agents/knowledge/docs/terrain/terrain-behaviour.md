# TerrainBehaviour (`src/terrain/terrain-behaviour.ts`)

This file manages the entire terrain system, handling chunk rendering, terrain modification via brushes (sculpting, painting, cutting holes), cave generation, and persistence across scene loads.

## Look here to
- How to modify the terrain's Level of Detail (LOD) behavior or LOD bias.
- Where to implement a new terrain modification tool (e.g., adding a new brush type).
- How to change the logic for biome calculation or biome map generation.
- How to alter the persistence format for saved terrain chunks or caves.
- How to modify the collision generation for terrain chunks or caves.
- Where to hook into the terrain update loop to refresh biomes or caves.

## Not here
- The definition of a single terrain chunk's data structure: see `terrain-data.ts`.
- The specific shader code used for rendering: see `terrain-shader.ts`.
- The physics simulation logic: see `physics-world.ts`.
- The base class implementation for entity behavior: see [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).

## How it works
### Initialization and Update Cycle
1. The `TerrainBehaviour` is initialized with `WebGL2RenderingContext` and `TerrainSettings`.
2. `initialize()` ensures at least one chunk exists if no data is pending.
3. `update(elapsed)` calls `sync()`, then `refreshBiomes()`, `refreshCaves()`, and `refreshColliders()` sequentially.
4. `sync()` manages the creation or destruction of `SceneEntity` instances corresponding to chunks in `this.grid` if the scene is available.
5. `refreshBiomes()` checks for changes in `this.relief` and updates chunk biome maps using `packBiomeLayers` and `reliefField`.
6. `refreshCaves()` checks for changes in caves or ground versions, recalculates cave meshes/holes, and updates entity states.
7. `refreshColliders()` iterates over existing chunk entities, rebuilding `ColliderBehaviour` if chunk heights have changed.

### Terrain Modification Flow (e.g., Sculpting)
1. A world point is converted to local terrain space using `toLocal()`.
2. The modification function (e.g., `sculpt()`, `paint()`) is called, which uses `this.history.saveAround()` to record the state change for undo/redo.
3. The modification is applied to the `this.grid`.
4. If the modification is part of an ongoing stroke, the change is recorded within the stroke context; otherwise, it is saved as a discrete undo step via `oneStep()`.

### Saving and Loading
1. `saveChunks()` iterates over `this.grid.all()` and serializes chunk data (heights, splats, holes, plants, biome) into `SavedTerrainChunk[]`.
2. `toJsonObject()` bundles chunk data, settings, and cave data into `JsonSerializedData`.
3. `loadChunks(saved)` clears existing chunks, iterates over `saved` data, and reconstructs `TerrainGrid` chunks, decoding binary data from base64 strings.

## Changing it
### Modifying Terrain LOD Behavior
1. Adjust `this.lodDistances` array in `TerrainBehaviour` to change the distance thresholds for LOD levels.
2. Modify `this.lodBias` to globally scale these distances.
3. Call `applyTerrainQuality(q)` or `applyLod()` to apply changes to existing chunk renderers.

### Implementing a New Terrain Brush Tool
1. Define the new brush logic (e.g., `newTool(...)`) in a new file, ensuring it accepts `TerrainGrid` and returns a boolean success.
2. Add a new public method to `TerrainBehaviour` (e.g., `newToolAt(...)`) that wraps the new logic.
3. This new method must utilize `this.history.saveAround()` or `this.oneStep()` to integrate with the existing undo/redo system.
4. Update the UI/input handling to call this new method.

### Changing Cave Generation Logic
1. Modify `addPit()` or `addTunnel()` to change how the initial `TerrainCave` is constructed.
2. If the change affects how the cave interacts with the ground, update the logic inside `refreshCaves()` to correctly calculate `groundChecksum` or `caveHoles`.
3. Ensure `caveBounds()` is updated if the geometry calculation changes.

## Contracts & pitfalls
- Changes to `this.grid` (e.g., `addChunk`, `removeChunk`) must be followed by a call to `this.sync()` to ensure entities match the grid state.
- Cave modifications (`addCave`, `removeCave`, etc.) must use `changeCaves()` to correctly interact with the `TerrainHistory` and `caveStates`.
- If `this.colliders` is true, any height change requires calling `refreshColliders()` to update the `ColliderBehaviour` on the corresponding `SceneEntity`.
- `toLocal()` relies on `this.transform.modelMatrix` being valid; if the transform is invalid, world-to-local conversions will fail or produce incorrect results.
- `refreshBiomes()` relies on `this.relief` being correctly structured; if `this.relief.biomes` is missing, biome calculations default to null weights.

## Configuration
No configuration.
