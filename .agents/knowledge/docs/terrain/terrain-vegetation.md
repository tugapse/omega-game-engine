# TerrainVegetationBehaviour (`src/terrain/terrain-vegetation.ts`)

This file manages the scattering, rendering, and lifecycle of vegetation (trees and props) across terrain chunks, integrating with terrain data and rendering systems.

## Look here to
- How to change the density or cell size of scattered vegetation.
- Where to modify the logic for chunk rebuilding based on terrain changes.
- How to define or alter a custom `VegetationSpecies` for scattering.
- What controls the rendering quality features like `impostors` or `roundLight`.
- How to implement custom collision/walking logic using `pushOut`.

## Not here
- The definition of a single plant mesh or its materials: defined in `VegetationPart` interface.
- The specific logic for terrain height/painting changes: handled by `TerrainBehaviour` ([terrain/terrain-behaviour.md]).
- The base implementation for entity lifecycle methods: provided by `EntityBehaviour` ([behaviours/entity-behaviour.md]).
- The structure of baked props: defined in `PropLibrary` and `PropSet` ([props/prop-set.md]).

## How it works
### Initializing Vegetation
1. An instance of `TerrainVegetationBehaviour` is created, receiving a `WebGL2RenderingContext` and an optional array of `VegetationSpecies`.
2. The constructor initializes `PropLibrary` and sets up internal state variables like `species`, `library`, and `seed`.
3. When `prepareToShow()` is called, it triggers `refresh()`.
4. `refresh()` checks if the terrain and scene are available and if `holdDuringStrokes` is true while the terrain is open; if so, it exits.
5. A `PlantField` is instantiated or retrieved, and its options (like `drawDistance`) are set based on the behaviour's properties.
6. The system iterates over all chunks from `terrain.grid.all()`.
7. For each chunk, it calculates a unique `key` based on terrain versions, configuration parameters (`seed`, `density`, `speciesVersion`, etc.), and the active `libraryKey`.
8. If the chunk's key is new or different, `TerrainScatter.place` is called to generate `ScatterItem`s, which are then passed to `field.set()` after being processed by `PlantCells.cut(this.pack(items))`.
9. After iterating, any chunks present in the map but not in the current terrain iteration are removed, and `field.settle()` is called.

### Updating State
1. `update(elapsed)` calls `super.update(elapsed)` and then calls `refresh()`.
2. `refresh()` executes the chunk iteration and rebuilding logic described above.

### Rendering Preparation
1. `pack(items)` is called to convert `ScatterItem`s into `PackedPlant` instances.
2. It checks if the combination of `speciesVersion`, `libraryKey`, `wind`, `impostors`, and `roundLight` has changed; if so, it resets `looksKey` and increments `generation`.
3. For each item, it determines if it uses a baked prop (`s.prop`) or individual parts.
4. If a prop is used, `Instancing.pack` is called using data from the `PropLibrary`.
5. If parts are used, `Instancing.pack` is called for each part, and a `PlantGroup` is created via `this.partLook`.
6. `this.lookFor` ensures that a `PlantGroup` (the "look") is generated only once per unique ID, using `PropDraws.group` if it's a prop, or creating a custom structure if it's a mesh part.

## Changing it
### Altering Chunk Rebuild Frequency
1. Modify `perFrame` in `TerrainVegetationBehaviour` to control how often chunks are rebuilt during an update cycle.
2. If you need to force a rebuild immediately outside of the update loop, call `rebuild()`.

### Changing Scattering Parameters
1. Modify `density`, `cell`, `water`, `woods`, or `open` in `TerrainVegetationBehaviour` to change the base scattering rules.
2. If you want to use a different set of species, pass a custom array to the constructor or modify `BuiltinTrees.species()` if using built-ins.

### Implementing a New Prop-Based Species
1. Define a new `VegetationSpecies` structure, providing `name`, `height`, `radius`, and setting the `prop` string to reference an entry in the `PropLibrary`.
2. Ensure the corresponding entry exists and is correctly configured in the `PropLibrary` via `PropEntries`.
3. Update `resolveSpecies` to correctly handle the new prop asset reference.

## Contracts & pitfalls
- The `refresh()` method relies on `terrain.grid.all()` providing a complete view of the terrain chunks; missing chunks will be deleted from the internal map.
- `pushOut` assumes the terrain object has a valid `toLocal` method and a `transform.modelMatrix` for coordinate conversion.
- The `libraryKey` generation relies on `JSON.stringify(this.entries)` being stable for the same set of enabled entries.
- If `holdDuringStrokes` is true, vegetation updates are blocked while the terrain is actively being modified via strokes.
- `PlantField` relies on `this.gl` being a valid `WebGL2RenderingContext` during its construction.

## Configuration
No configuration.
