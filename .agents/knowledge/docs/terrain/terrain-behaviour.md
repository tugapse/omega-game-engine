# TerrainBehaviour (`src/terrain/terrain-behaviour.ts`)

This file manages the entire terrain system, controlling chunk rendering, heightmap manipulation, biome generation, cave carving, and physics collision for a terrain entity.

## Look here to
- How do I change the LOD distances or bias for terrain chunks?
- Where do I modify the logic for calculating biome weights based on relief settings?
- How can I add a new cave shape or modify existing ones?
- What is the correct flow for updating physics colliders after terrain edits?
- How should I implement a custom terrain editing tool (e.g., sculpting, painting)?
- Where is the logic to load terrain data from a saved JSON structure?

## Not here
- The specific implementation of chunk rendering is in [terrain/terrain-chunk-renderer.md](/src/terrain/terrain-chunk-renderer.md).
- The definition of terrain data structures like `TerrainGrid` is in [terrain/terrain-data.md](/src/terrain/terrain-data.md).
- The physics world integration is handled by [physics/physics-world.ts](/src/physics/physics-world.ts).
- The core entity structure is defined in [entities/entity.ts](/src/entities/entity.ts).

## How it works
### Initialization Flow
1. `TerrainBehaviour.instanciate(gl)` creates the instance, initializing `this.grid` and `this.material`.
2. `initialize()` checks if `this.pending` is null and `this.grid.count` is 0; if so, it adds a flat chunk at (0, 0).
3. `sync()` is called, which handles loading pending chunks if available, and then iterates over `this.grid.all()` to create or update `SceneEntity`s and `TerrainChunkRenderer`s.
4. `update(elapsed)` calls `sync()`, then `refreshBiomes()`, `refreshCaves()`, and `refreshColliders()` sequentially to update state.

### Biome Refresh Flow
1. `refreshBiomes(force)` calculates a signature (`sig`) based on `this.biomeStamp`, material layers, and chunk biome data.
2. If the signature matches `this.biomeSeen` (and `force` is false), the function returns early.
3. `this.biomeSeen` and `this.biomeRelief` are updated.
4. `TerrainRelief.field` calculates weights across the terrain area using `Heightmaps.areaOf(this.grid)` and `this.grid.biomeOverrides()`.
5. The function iterates over `this.grid.all()`, calculates the biome map for each chunk using the weights, and updates `c.biomeMap`.

### Cave Refresh Flow
1. `refreshCaves(force)` checks if the state signature (`caveSignature`) matches `this.caveSeen`.
2. It identifies caves that need processing by comparing `this.caves` against `this.caveStates`.
3. For each cave, it calculates a shape signature and checks if the ground versions (`versions`) have changed.
4. If dirty, it calculates `CaveShape.bounds(cave)` and updates `this.caveStates`.
5. It iterates over chunks, calling `CaveMesher.holes` to update `c.holes` if the cave regions intersect the chunk.
6. `applyCaveShapes()` updates the `TerrainShader` on affected chunks with cave shapes.
7. For dirty caves, it calls `makeCaveEntity()` to create/update the `SceneEntity` and updates the chunk versions again.

### Terrain Editing Flow (e.g., `sculptAt`)
1. `sculptAt` first calls `this.history.saveAround(this.grid, ...)` to save the local area state.
2. It then calls `TerrainBrush.sculpt(this.grid, ...)` to apply the modification.
3. The result is returned, indicating if any change occurred.

## Changing it
### Modifying Biome Calculation Logic
1. Modify the logic inside `refreshBiomes()` where `TerrainRelief.field` is called to alter how weights are derived.
2. If the calculation relies on specific chunk data, ensure `this.grid.biomeOverrides()` is correctly populated before calling `refreshBiomes()`.
3. If the biome stamp needs to be manually advanced outside of data changes, call `this.biomesChanged()`.

### Implementing a New Terrain Shaping Tool
1. Define the new shaping logic (e.g., a new function in `TerrainShaping`) that accepts `TerrainGrid` and local coordinates.
2. Implement a new public method in `TerrainBehaviour` that wraps this logic, similar to `stampAt` or `terraceAt`.
3. Ensure the new method correctly calls `this.history.saveAround()` before execution and returns a boolean indicating modification.

### Adjusting Cave Mesh Generation Parameters
1. Modify the `CaveMesher.create` call within `makeCaveEntity()` to change the default spacing or size calculation.
2. Adjust the `caveSpacing` property or the logic within `CaveShape.bounds(cave)` if the spatial relationship between caves and chunks needs changing.
3. If the entity creation fails, the fallback is `null`, so check the return value of `makeCaveEntity()` in `refreshCaves()`.

## Contracts & pitfalls
- The `caveSignature` relies on `this.caves` and `this.grid.all()` state; any change to these without updating the signature will cause unnecessary recalculations.
- `refreshCaves` relies on `CaveShape.boxesMeet` for determining which chunks are affected by a cave; ensure this geometry check is robust.
- When using `toLocal()`, the transformation matrix `this.transform.modelMatrix` must be valid and invertible for accurate coordinate conversion.
- `heightAt` returns `undefined` if `throughHoles` is false and the point is inside a hole, which is the expected behavior for collision/raycasting.
- `layerWeightsAt` assumes the terrain is not inside a hole; if it is, it returns zeroed weights.

## Configuration
No configuration.
