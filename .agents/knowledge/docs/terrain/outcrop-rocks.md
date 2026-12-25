# OutcropRocks (`src/terrain/outcrop-rocks.ts`)

This file manages the procedural generation, meshing, and instancing of rock outcrops within a terrain system based on terrain suitability and configuration.

## Look here to
- How do I calculate the initial candidate positions for rocks within a specific area?
- Where is the logic to determine if a rock placement is suitable based on slope, height, and terrain layers?
- How do I generate the necessary `MeshData` for different rock variants?
- How are the final rock instances packed into buffers for rendering via `Instancing`?
- What are the default parameters used when generating rocks if no `OutcropOptions` are provided?

## Not here
- The definition of `TerrainGrid` or how `ground.grid.cellAt` operates: ([terrain/terrain-data.md](terrain/terrain-data.md)).
- The specific implementation details of rock mesh generation: ([core/mesh.md](core/mesh.md)).
- The logic for how `PropEntries` determine fit based on cover data: ([terrain/prop-entries.md](terrain/prop-entries.md)).

## How it works
### Generating Rock Candidates (`OutcropRocks.place`)
1. The function iterates over grid cells (`i0` to `i1`, `j0` to `j1`) covering the input `area`.
2. For each cell, a random candidate position (`x`, `z`) is generated using `SeededRandom` based on the seed and cell coordinates.
3. Checks are performed to ensure the candidate is within the area and on valid terrain (`ground.grid.cellAt`, `c.holeAtLocal`).
4. Water level check: If `o.water` is set, the candidate height (`h`) must be above it.
5. Slope calculation: The surface normal (`n`) is retrieved, and the slope in degrees is calculated.
6. Suitability check (`fit`):
    - If `o.fill` is true, `fit` is calculated using `Smooth.band` on slope and height, potentially modified by layer suitability (`ground.cover`).
    - `fit` is then refined by noise clustering if `o.clusters > 0`.
    - Finally, `fit` is modulated by the terrain's plant channel suitability (`PlantChannels.fit`).
7. If the random value (`r0`) is greater than or equal to `fit`, the candidate is skipped.
8. If accepted, multiple rocks are generated along the hillside direction (`across`), calculating their specific positions (`rx`, `rz`), size, and height, and adding them to the `out` array.

### Generating Mesh Data (`OutcropRocks.meshes`)
1. The function iterates from 1 up to `count`.
2. For each iteration, a `RockMesh` is created using a variant-specific seed.
3. The vertices and normals from the generated mesh are scaled by a `long` factor dependent on the variant index.
4. A new `MeshData` object is constructed, using the scaled vertices/normals and UV coordinates set to `uvX`.

### Instancing Rock Data (`OutcropRocks.instances`)
1. The function counts how many rocks belong to each `variant` from the input `rocks` array.
2. It initializes an array of `Float32Array` buffers, one for each variant, sized according to the counts.
3. It iterates through the `rocks` array, calling `Instancing.pack` to populate the correct buffer for each rock instance.

### Applying Prop Entries (`OutcropRocks.entryInstances`)
1. The function iterates over input `rocks`, determining the terrain height (`h`) and slope at each rock's location.
2. For each rock, it calculates the terrain cover data using `ground.cover`.
3. It calculates a suitability score (`fits[k]`) for every enabled entry using `PropEntries.fit`.
4. A hash is generated to select a single best entry (`k`) using `PropEntries.pick`.
5. If the entry is built-in, the rock is added to `builtin`.
6. If a prop set is available, the rock is scaled based on the entry's footprint and size parameters, and its data is added to a map keyed by `${k}:${r.variant % set.lods.length}`.
7. Finally, the map entries are converted into `Float32Array` buffers.

## Changing it
### Adjusting Rock Placement Density and Size
1. Modify `DEFAULT_OUTCROPS.density` or `DEFAULT_OUTCROPS.size` to change the base probability and scale of generated rocks.
2. If modifying `OutcropRocks.place`, ensure that any dependent systems consuming the output `OutcropRock[]` are aware of the new scale/density ranges.

### Changing Rock Mesh Generation Parameters
1. Modify the parameters passed to `RockMesh.create` within `OutcropRocks.meshes` (e.g., `detail`, `lumps`, `chips`).
2. If these changes affect rendering performance or visual fidelity, update corresponding tests in the repository.

### Altering Prop Entry Selection Logic
1. Modify the logic inside `OutcropRocks.entryInstances` where `PropEntries.fit` is called, or change the fallback logic (`ANY_LAYER` vs `layers`).
2. If changing how `PropEntries.pick` selects an entry, verify that the resulting `Map<string, Float32Array>` structure remains compatible with downstream rendering pipelines.

## Contracts & pitfalls
- The `place` method assumes that if `o.fill` is false, the suitability relies entirely on `PlantChannels.fit` and `o.density`.
- The calculation of `across` relies on the surface normal `n` being non-null; failure to provide a normal results in a default slope of 0.
- The `entryInstances` method relies on `PropEntries.pick` returning a valid index (`k >= 0`); if it returns negative, the rock is silently dropped.
- The `OutcropRocks.meshes` function assumes `count >= 1` when calculating `long` scaling, otherwise division by zero might occur if `count` is 0 (though `Math.max(1, count)` mitigates this).

## Configuration
No configuration.
