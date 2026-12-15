# TerrainPropEntries (`src/terrain/terrain-prop-entries.ts`)

This file defines the structure for terrain prop entries, manages the loading of prop assets, and contains logic for determining prop placement suitability and rendering setup.

## Look here to
- How do I define a new `TerrainPropEntry` for a scattering behaviour?
- Where is the logic to check if a prop fits a specific location based on height and slope?
- How should I load a specific prop asset into the `PropLibrary`?
- What is the process for calculating the correct Level of Detail (LOD) for a drawn prop?
- How do I convert raw, saved prop data into validated `TerrainPropEntry` objects?

## Not here
- The specific implementation of rendering behavior is in [behaviours/renderer/instanced-mesh-renderer-behaviour.md](/behaviours/renderer/instanced-mesh-renderer-behaviour.md).
- The definition of a loaded prop asset is in [props/prop-set.ts](/props/prop-set.md).
- The core resource loading mechanism is in [core/resources/resources.ts](/core/resources/resources.md).

## How it works
### Loading a Prop Asset
1. A request for a prop asset (`asset`) is made via `PropLibrary.get(asset)`.
2. If the asset is not in `this.sets`, a promise is initiated via `Resources.for(this.gl).getProp(asset)`.
3. On success, the `PropSet` is stored in `this.sets`, and `this.version` is incremented.
4. On failure, a warning is logged, and `this.sets` is set to `null` for that asset.
5. The loading promise is tracked in `this.loading` until completion, at which point it is deleted.

### Calculating Prop Fit
1. `entryFit(entry, cover, fallback, h, slope)` is called to determine suitability.
2. It first sums the layer cover weights from `entry.layers` or `fallback`.
3. If `entry.heights` is present, the fit is multiplied by a `smoothstep` function based on the ground height (`h`).
4. If `entry.slope` is defined, the fit is further multiplied by a factor based on the ground slope.
5. The final result is clamped to a maximum of 1.

### Picking a Prop Entry
1. `pickEntry(fits, entries, r)` calculates the total weighted suitability (`total`) by summing `fits[k] * entries[k].weight`.
2. If `total <= 0`, it returns -1.
3. It then iterates, subtracting the weighted share (`fits[k] * entries[k].weight`) from a random pick value (`r * total`) until the pick falls below zero, returning the index `k`.

### Creating a Prop Draw Instance
1. `makePropDraw` is called to create a transient `SceneEntity` (`e`).
2. The entity is configured to parent to the behaviour's entity and is assigned an `InstancedMeshRendererBehaviour` (`r`).
3. The renderer is configured with the prop's mesh data (`propMesh`), material, and shadow settings.
4. A `LitShader` is instantiated and shared across renderers of the same kind.
5. The entity is given the renderer behaviour, and the resulting `PropDraw` structure is returned.

### Updating Prop LOD
1. `setPropLod(gl, draw, distance)` determines the required LOD using `propLodAt(draw.set.header, distance)`.
2. If the calculated LOD differs from `draw.lod`, the mesh data in the renderer is updated using `propMesh(draw.set, draw.variant, lod)`.
3. If the shader is initialized, its buffers are re-initialized with the new mesh data.

## Changing it
### Adjusting Prop Size Scaling
1. Modify the `PROP_METRES` object in `src/terrain/terrain-prop-entries.ts` to change reference sizes for categories like 'tree' or 'stone'.
2. If the change affects how props are interpreted, ensure related systems consuming `PROP_METRES` are aware.

### Modifying Prop Entry Validation on Load
1. Change the validation logic inside `readPropEntries` in `src/terrain/terrain-prop-entries.ts`.
2. If changing validation rules, ensure that `writePropEntries` correctly serializes the new structure if necessary.

### Changing Prop Loading Behavior
1. Modify the error handling within `PropLibrary.get` in `src/terrain/terrain-prop-entries.ts`.
2. If changing how loading failures affect the scene, ensure the calling code respects the `null` return value.

## Contracts & pitfalls
- `TerrainPropEntry.layers` must contain integers between 0 and 7, as validated in `readPropEntries`.
- `PropLibrary.get` returns `null` while loading or if loading fails; consumers must handle this state.
- `entryFit` assumes that if `entry.layers` is empty, the `fallback` layers provided must be valid for the cover array.
- `propUnit` returns 1 if the prop's footprint (`f`) is missing or has zero dimensions, which affects scaling calculations.
- `MAX_PROP_ENTRIES` limits the number of entries processed in `readPropEntries` to 8.

## Configuration
No configuration.
