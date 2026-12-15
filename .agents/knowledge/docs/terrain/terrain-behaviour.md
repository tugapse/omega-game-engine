# TerrainBehaviour (`src/terrain/terrain-behaviour.ts`)

This file manages the entire terrain system, handling chunk rendering, heightmap manipulation, biome generation, cave carving, and physics collision for a terrain entity.

## Look here to
- How do I force a biome recalculation on the next frame?
- Where is the logic to create a cave mesh and its associated entity?
- How can I modify the terrain by applying a stamp shape at a world point?
- What is the process for loading terrain chunks from serialized data?
- How do I change the Level of Detail (LOD) distances for rendering chunks?
- How is the terrain's world height calculated at a specific world coordinate?

## Not here
- The definition of a single chunk's data structure: see `terrain-data.ts`.
- The specific implementation of rendering a single chunk: see `terrain-chunk-renderer.ts`.
- The physics world interaction logic: see `physics-world.ts` and `physics/collider-behaviour.ts`.

## How it works
### Frame Update Cycle
1. `update(elapsed)` is called, which calls `sync()`, `refreshBiomes()`, and `refreshCaves()`.
2. `sync()` checks for pending data (`this.pending`) and loads it via `loadChunks()`. It then iterates over `this.grid.all()` to ensure every chunk has a corresponding `SceneEntity` in `this.chunkEntities`, creating new ones or removing stale ones.
3. `refreshBiomes()` calculates biome maps for all chunks if the signature changes, using `reliefField()` and `gridArea()`.
4. `refreshCaves()` checks the `caveSignature()` against `this.caveSeen`. If different, it processes caves: it checks for state changes, calculates `caveHoles()`, calls `applyCaveShapes()` to update shaders, and creates/updates `SceneEntity`s for caves via `makeCaveEntity()`.
5. `refreshColliders()` iterates over `this.chunkEntities` and updates or adds `ColliderBehaviour` instances based on the chunk's `heightVersion` and presence of holes.

### Terrain Editing Flow (e.g., Sculpting)
1. An editing function like `sculptAt()` is called, which first calls `this.history.saveAround()` to save the local grid state around the operation point.
2. The core modification function (e.g., `sculpt()`) is executed on `this.grid`.
3. If the operation is part of a larger sequence, `this.oneStep()` ensures the change is wrapped in a history block.
4. After editing, `this.sync()` and `this.refreshColliders()` are called to reflect the changes in rendering and physics.

### Terrain Saving Flow
1. `saveChunks()` iterates over `this.grid.all()`, serializing height data to Base64, and packaging splat, holes, and biome data into `SavedTerrainChunk` objects.
2. `toJsonObject()` aggregates the grid chunks, caves, and relief settings into a `JsonSerializedData` object for external saving.

## Changing it
### Modifying Biome Calculation Logic
1. Adjust the biome calculation by modifying the logic within `refreshBiomes()`, specifically where `reliefField()` or `packBiomeLayers()` are called.
2. If the biome calculation relies on new input data, ensure `biomesChanged()` is called when that data changes to force a recalculation.
3. If the biome map structure changes, update the logic in `biomeWeightsAt()` to handle the new structure.

### Implementing a New Terrain Modification Tool
1. Define the new modification function (e.g., `newToolAt()`) that accepts world coordinates and brush settings.
2. Wrap the core modification logic inside `this.history.saveAround()` to ensure undo/redo capability.
3. Call `this.grid.all()` to iterate over chunks affected by the tool and call `this.sync()` afterward to update rendering and collision.

### Changing Chunk Loading Behavior
1. Modify `loadChunks(saved: SavedTerrainChunk[])` to handle new fields in `SavedTerrainChunk` or change how existing fields (like `splat` or `plants`) are deserialized from Base64.
2. Ensure `fromJson(jsonObject)` correctly maps the incoming JSON structure to the internal state, especially for `this.pending`.

## Contracts & pitfalls
- Cave mesh generation relies on `caveMesh()` and `caveBounds()`; if these change, `refreshCaves()` will likely fail or produce incorrect geometry.
- The `caveSignature()` relies on the exact structure of `TerrainCave` nodes and edges; any change to `TerrainCave` definition requires updating this signature logic.
- `refreshColliders()` assumes `c.heightVersion` is the authoritative source for collision updates; if height changes occur outside of editing flows, this versioning might become stale.
- `layerWeightsAt()` assumes `this.scratchNormal` and `this.scratchWorld` are correctly populated by `this.grid.normalAt()` and `this.grid.heightAt()` respectively.
- `toBase64`/`fromBase64` functions handle specific byte/string conversions; changes to data types stored in chunks must respect these encoding boundaries.

## Configuration
No configuration.
