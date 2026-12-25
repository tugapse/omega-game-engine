# TerrainBehaviour (`src/terrain/terrain-behaviour.ts`)

This file manages the entire terrain system, controlling chunk rendering, heightmap manipulation, biome generation, cave carving, and physics collision for a terrain entity.

## Look here to
- How do I modify the LOD distances or bias for terrain chunks?
- Where should I change the logic for refreshing biome maps based on `relief` settings?
- How do I add a new cave type or modify the cave generation process (pit/tunnel)?
- What is the correct flow for updating physics colliders after terrain edits?
- How can I implement a new terrain shaping tool (e.g., a new stamp shape)?
- Where is the logic to load terrain data from a saved JSON structure?

## Not here
- The definition of a single chunk's data structure: `SavedTerrainChunk` is defined here, but its contents are managed by `TerrainChunkData` (in `./terrain-data`).
- The implementation of specific brush functions like `TerrainBrush.sculpt` or `TerrainShaping.ramp`: these are imported from `./terrain-brush` and `./terrain-shapes`.
- The core physics simulation loop: managed by `PhysicsWorld` ([physics/physics-world.ts]).
- The entity lifecycle management: handled by `EntityBehaviour` ([behaviours/entity-behaviour.md]).

## How it works
### Initialization Flow
1. `TerrainBehaviour.instanciate` is called, creating the instance with a `WebGL2RenderingContext`.
2. The `constructor` initializes `this.grid` using `DEFAULT_TERRAIN_SETTINGS` and sets up `this.material`.
3. `initialize()` checks if `this.pending` is null and `this.grid.count` is 0; if so, it adds a flat chunk at (0, 0).
4. `sync()` is called, which checks for pending data (`this.pending`) and loads it via `loadChunks` if present.
5. `sync()` iterates over `this.grid.all()`, creating a `SceneEntity` for each chunk if one doesn't exist, and adds the `TerrainChunkRenderer` behaviour.

### Per-Frame Update Flow
1. `update(elapsed)` calls `sync()` to ensure entities match the grid state.
2. `refreshBiomes()` is called to recalculate biome maps if the signature has changed or `force` is true.
3. `refreshCaves()` is called to check for cave state changes, recalculate holes, generate meshes, and update entity representations.
4. `refreshColliders()` is called to rebuild or update `ColliderBehaviour` instances for chunks whose height versions have changed.

### Terrain Editing Flow (e.g., Sculpting)
1. An editing function like `sculptAt` is called, which first calls `this.history.saveAround()` to save the local state around the operation point.
2. The core modification logic (e.g., `TerrainBrush.sculpt`) is executed on `this.grid`.
3. If the stroke is initiated, `beginStroke` is called, and `endStroke` finalizes the history step.
4. After modification, `sync()` or `refreshColliders()` is typically called to reflect the changes in rendering or physics.

### Saving/Loading Flow
1. `saveChunks()` iterates over `this.grid.all()`, serializing chunk data (heights, splats, holes, plants, biome) into `SavedTerrainChunk` objects.
2. `toJsonObject()` aggregates the grid chunks, material, caves, and relief into a `JsonSerializedData` object.
3. `fromJson()` deserializes the data: it loads caves, sets the `relief`, and populates `this.pending` with the chunk data, which is then processed by `sync()` on the next frame.

## Changing it
### Modifying Biome Calculation Logic
1. Adjust the biome calculation by modifying the logic inside `refreshBiomes()`, specifically where `TerrainRelief.field` is called or how `w` is used to populate `c.biomeMap`.
2. If the biome calculation depends on new external data, ensure the signature check (`sig`) is updated to include that data source.
3. If the biome calculation is triggered by an external event, ensure `biomesChanged()` is called when the underlying `relief` data changes.

### Implementing a New Terrain Shaping Tool
1. Define the new shape logic in a new function within `./terrain-shapes` (or similar).
2. Implement a wrapper method in `TerrainBehaviour` (e.g., `newToolAt`) that calls `this.oneStep()` around the new shaping function.
3. Ensure the new tool logic correctly interacts with `this.history.saveAround()` to track changes to `this.grid`.

### Changing Cave Generation Parameters
1. Modify `addPit()` or `addTunnel()` to accept new parameters or use different internal calculation methods.
2. If the change affects how the cave is represented, update the `CaveShape.pit` or `CaveShape.pit` calls.
3. Ensure that if the cave structure changes, `refreshCaves()` correctly detects the change via `caveSignature()` to trigger mesh regeneration.

## Contracts & pitfalls
- **History Dependency:** All editing functions (`sculptAt`, `paintAt`, `stampAt`, etc.) rely on `this.history` being correctly managed via `beginStroke`/`endStroke` or `oneStep`. Failure to wrap edits will result in un-undoable changes.
- **World vs. Local Space:** All editing functions must correctly convert world coordinates (input) to local coordinates using `this.toLocal()` before interacting with `this.grid`.
- **Cave State Tracking:** `refreshCaves()` relies heavily on `caveSignature()` matching the previous state (`this.caveSeen`) to avoid redundant, expensive mesh/collider updates.
- **Serialization Fidelity:** Loading chunks requires matching the expected structure of `SavedTerrainChunk` and correctly handling the potential shift between `OLD_PLANT_CHANNELS` and `PLANT_CHANNELS` during deserialization in `loadChunks`.
- **Collider Dependency:** `refreshColliders()` requires `c.heightVersion` to be accurate; if terrain modification bypasses height updates, colliders will be stale.

## Configuration
No configuration.
