# TerrainBehaviour (`src/terrain/terrain-behaviour.ts`)

This file manages the entire terrain system, encompassing chunk rendering, heightmap manipulation, biome generation, cave carving, and physics collision for a terrain entity.

## Look here to
- How do I change the LOD distances or bias for terrain chunks?
- Where do I modify the logic for refreshing biome maps based on `relief` settings?
- How can I add or modify caves (pits/tunnels) and ensure they update rendering/collision?
- What is the correct flow for saving and loading the terrain state, including chunks and caves?
- How do I apply a specific sculpting tool or brush stroke at a world point?
- What must I know about the `caveSignature` to prevent unnecessary recalculations?

## Not here
- The specific definition of a chunk's data structure: `SavedTerrainChunk` is defined here, but its contents are managed by `TerrainBytes`.
- The implementation details of rendering a single chunk: handled by `TerrainChunkRenderer` ([./terrain-chunk-renderer.md]).
- The specific physics implementation for collisions: managed by `ColliderBehaviour` ([../physics/collider-behaviour.md]) and `PhysicsWorld` ([../physics/physics-world.md]).
- The definition of terrain layers and their blending logic: handled by `TerrainLayers` ([./terrain-rules.md]).

## How it works
### Initialization Flow
1. `TerrainBehaviour.instanciate(gl)` creates the instance, initializing `TerrainGrid` and `TerrainMaterial`.
2. `initialize()` checks if `pending` is null and `grid.count` is 0; if so, it adds a flat chunk at (0, 0).
3. `sync()` is called to ensure entities match the grid state, loading `pending` data if present.
4. `update(elapsed)` calls `catchUp()`, which in turn calls `sync()`, `refreshBiomes()`, `refreshCaves()`, and `refreshColliders()`.

### Biome Refresh Flow
1. `refreshBiomes(force)` calculates a signature based on `biomeStamp`, material layers, and chunk biome data.
2. If the signature matches `biomeSeen` (and `force` is false), the function returns early.
3. If recalculation is needed, `this.material.biomeLayers` is updated using `Biomes.packLayers`.
4. `TerrainRelief.field` calculates weights across the terrain area, which are then sampled for every chunk using `TerrainRelief.field` and stored in `c.biomeMap`.

### Cave Refresh Flow
1. `refreshCaves(force)` checks if the state has changed using `caveSignature()`.
2. If changed, it iterates over caves, calculating bounds (`CaveShape.bounds`) and checking against chunk versions (`CaveMesher.groundChecksum`).
3. If dirty, the cave is marked for update, and `CaveMesher.holes` is used to update chunk holes (`c.setHoles(mask)`).
4. `applyCaveShapes()` updates the `TerrainShader` on affected chunks with cave shapes.
5. For dirty caves, `makeCaveEntity()` generates and adds a `SceneEntity` with a `MeshRendererBehaviour` and optionally a `ColliderBehaviour`.

### Terrain Editing Flow (Sculpting/Painting)
1. Editing functions like `sculptAt` or `paintAt` first call `this.history.saveAround()` to record the state around the operation point.
2. The core modification is performed by calling functions in `TerrainBrush` (e.g., `TerrainBrush.sculpt`, `TerrainBrush.paint`).
3. The operation is wrapped in `this.oneStep()` or `this.history.begin()/end()` to ensure atomic undo/redo capability on the `TerrainGrid`.

### Chunk Synchronization Flow
1. `sync()` iterates over `this.grid.all()`.
2. For each chunk, it checks if an entity exists in `chunkEntities`. If not, a new `SceneEntity` is created, a `TerrainChunkRenderer` is attached, and `applyLod()` is called.
3. If an entity exists but the grid state changed (checked via `c.heightVersion`), the entity is updated/re-added.
4. If entities exist but the grid has fewer chunks, entities are removed.

## Changing it
### Modifying Biome Calculation Logic
1. Adjust the logic within `refreshBiomes()` to change how `TerrainRelief.field` is called or how the resulting weights are mapped to `c.biomeMap`.
2. If the biome calculation relies on new data, ensure `biomesChanged()` is called when that data changes.
3. If the signature check is too strict, modify the condition: `if (!force && !stale && this.relief === this.biomeRelief && sig === this.biomeSeen) return;`.

### Changing Cave Generation Parameters
1. Modify the logic inside `addPit()` or `addTunnel()` to alter how `CaveShape.pit` or `CaveShape.pit` are called, changing default radii or roughness.
2. If the cave generation depends on external data, ensure `caveSignature()` is updated to include that data in its hash calculation.
3. To change how caves are rendered, modify `makeCaveEntity()` to alter the parameters passed to `CaveMesher.create`.

### Implementing a New Terrain Modification Tool
1. Create a new function that wraps the modification logic (e.g., `newToolAt(...)`).
2. This function must call `this.history.saveAround(this.grid, local[0], local[2], r)` before modification.
3. The core modification should use `TerrainBrush` or `TerrainShaping` functions, potentially requiring a new helper function that updates `c.heights` or `c.splat`.
4. If the change affects biome/splat, ensure `sync()` or `refreshBiomes()` is called afterward.

## Contracts & pitfalls
- **History Dependency:** All terrain edits (`sculptAt`, `paintAt`, `holesAt`, etc.) rely on `this.history` being correctly managed (calling `begin`/`end` or `saveAround`). Failure to wrap an edit results in non-undoable changes.
- **Cave State:** `refreshCaves` relies on `caveSignature()` to prevent redundant work. If the internal state of a `TerrainCave` changes without affecting its node/edge data, the signature check might fail to trigger an update.
- **World Transformation:** World coordinates must be correctly converted to local coordinates using `toLocal()` before interacting with `TerrainGrid` methods.
- **Serialization:** `saveChunks()` relies on `TerrainBytes` correctly encoding height data (16-bit) and splat/hole data.
- **Collider Dependency:** `refreshColliders` requires `PhysicsWorld.main` to be available and relies on `c.heightVersion` matching the stored version in `colliderVersions` to skip recalculation.

## Configuration
No configuration.
