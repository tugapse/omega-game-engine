# TerrainGrassBehaviour (`src/terrain/terrain-grass.ts`)

This file manages the dynamic rendering, placement, and lifecycle of grass tufts across terrain tiles based on camera proximity and terrain state changes.

## Look here to
- How to force a complete rebuild of all grass tiles when core parameters change?
- Where to adjust the grass rendering distance (`radius`) and density (`density`) based on quality settings?
- How to modify the grass appearance by changing the `kinds` array or enabling library entries?
- What triggers the grass tiles to be created or dropped based on camera movement?
- How to ensure grass tiles are correctly serialized and deserialized with custom properties like `kinds` and `wind`?

## Not here
- The definition of a single grass tuft's shape or size: found in `GrassTiles` module.
- The implementation of rendering individual grass instances: handled by `InstancedMeshRendererBehaviour` ([behaviours/renderer/instanced-mesh-renderer-behaviour.md](/behaviours/renderer/instanced-mesh-renderer-behaviour.md)).
- The core terrain grid access and height retrieval: provided by `TerrainBehaviour` ([./terrain-behaviour.md](/src/terrain/terrain-behaviour.md)).
- The low-level WebGL context management: handled by the `gl` parameter passed during instantiation.

## How it works
### Initial Setup and State Management
1. The `TerrainGrassBehaviour` is instantiated, initializing `LitMaterial` and `GrassTiles.tuft()` for the mesh, and creating a `PropLibrary`.
2. The `update(elapsed)` method calls `refresh()` every frame.
3. `refresh()` checks for the existence of `terrain` and `scene`, determines the camera position (`eye`), and calls `resolveKinds()` to prepare draw data.
4. It calculates the horizontal reach based on `radius` and the vertical distance (`above`) from the ground.
5. It iterates over tiles within the calculated reach, determining the required tile key based on terrain chunk versions and grass parameters.
6. For each tile, it checks if it needs to be created (if it doesn't exist or the key has changed) and calls `make()` or `makeFromEntries()`.
7. It calculates the falloff factor (`f`) and updates the draw count and LOD for the tile's parts.
8. After iterating, it checks all existing tiles against the set of tiles that *should* exist (`want`) and drops any missing tiles.

### Tile Creation (Built-in Kinds)
1. If no library entries are enabled, `make()` calls `GrassTiles.create()` to generate grass data based on terrain coverage (`Biomes.cover`).
2. If only one kind is present, the data is used directly; otherwise, `GrassTiles.split()` distributes the data across multiple kinds based on `patches`.
3. For each resulting group, `kindPart()` is called to instantiate a `SceneEntity` with an `InstancedMeshRendererBehaviour` for that specific `GrassKind`.

### Tile Creation (Library Entries)
1. If library entries are enabled, `makeFromEntries()` is called.
2. It maps enabled entries to their corresponding assets from `this.library`.
3. `PropTiles.create()` generates groups based on terrain coverage, using scaled prop data.
4. If an entry is a built-in prop, it is mapped to a `DrawnKind` and rendered via `kindPart()`.
5. If it's a library prop, `PropTiles.splitVariants()` is used, and for each variant, a `PropDraws` object is created and added to the scene.

## Changing it
### Adjusting Grass Rendering Distance
1. Modify the `radius` property in `TerrainGrassBehaviour` to change the maximum distance grass is rendered from the camera.
2. If the change needs to be dynamic based on quality, ensure `applyTerrainQuality(q)` is called with the desired `TerrainQuality` object.

### Changing Grass Appearance (Mixing Kinds)
1. Modify the `kinds` array in `TerrainGrassBehaviour` to change the available `GrassKind` definitions.
2. Adjust `patches` (0.0 to 1.0) to control the mixing behavior (even vs. patchy).
3. If using library entries, modify the `entries` array to enable/disable specific props or change their configuration.

### Changing Grass Tile Generation Logic
1. To change the underlying grass generation algorithm (e.g., how coverage is calculated), modify the callback passed to `GrassTiles.create()` within `make()`, specifically the call to `Biomes.cover()`.
2. To change how library props are instantiated, modify the logic inside `makeFromEntries()` where `PropDraws.create()` is called, potentially altering the `shadows` or `lod` parameters.

## Contracts & pitfalls
- The `key` used to identify a tile (`chunk.heightVersion:chunk.splatVersion:...:numbers`) must remain consistent for the same terrain state; changing any component of `numbers` (like `this.kindsKey` or `this.libraryKey`) will force a full rebuild (`rebuild()`).
- `resolveKinds()` relies on `JSON.stringify` of `this.kinds` and `this.patches` to generate `this.kindsKey`; ensure these properties are stable when expecting existing tiles to persist.
- Tile parts are transient entities (`e.transient = true`) and must be correctly removed via `drop(t)` when the tile is dropped or rebuilt.
- The `wind` vector must be set before the first tiles are made, as it is used in `kindPart()` for renderer configuration.
- When using library entries, the `BUILTIN_PROP` prefix dictates whether the tile uses the built-in `GrassKind` logic or the library prop logic in `makeFromEntries()`.

## Configuration
No configuration.
