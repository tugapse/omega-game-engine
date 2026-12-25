# PlantField (`src/terrain/plants/plant-field.ts`)

This class manages the spatial organization and rendering preparation for plants across a terrain, handling view-dependent batching and level-of-detail for shadows.

## Look here to
- How do I update the draw distance or shadow coarseness for plant rendering?
- Where is the logic to determine if a view needs to re-calculate plant batches?
- How should I register or unregister plant data for a specific terrain chunk?
- What is the flow for preparing batches for a camera view versus a light shadow view?
- How do I ensure plant batches are correctly cleaned up when a chunk is removed?

## Not here
- The definition of a plant group or its levels of detail: see [terrain/plants/plant-group.md].
- The core spatial indexing structure: see [../../core/spatial.md] (QuadTree, Boxes).
- The definition of a scene entity: see [entities/entity.md].

## How it works
### Initializing and Updating Plant Data
1. The `PlantField` is initialized with a `WebGL2RenderingContext` and a `SceneEntity` representing the terrain.
2. Data is added or removed via `set(chunk: string, cells: PlantCell[])`, which updates the internal `cells` map and triggers a call to `this.look(p.group)` for every plant part added.
3. Calling `settle()` builds the `QuadTree` from all current plant cells and cleans up any `Looks` that no longer reference any plant groups.

### Preparing for a View (Camera)
1. `prepareView(planes: Float32Array, eye: vec3)` calls the internal `prepare('view', ...)` method.
2. If `this.tree` is null, `this.plant()` is called to build the QuadTree.
3. The required parameters (`asked`) are constructed, including options, view planes, and eye position. If `PlantField.same(asked, this.asked['view'])` is true, the process exits early.
4. `this.pick('view', ...)` queries the QuadTree to find visible cells, sorts them by distance, and determines the necessary LOD levels for each plant group.
5. The resulting `Pick` data is used to aggregate counts into `totals`.
6. For each `Looks` entry, the corresponding `PlantBatch` is instructed to `begin()` with the total count, then each `Pick` adds its data to the batch, and finally, the batch is instructed to `end()`.

### Preparing for Shadows (Lights)
1. `prepareShadows(views: readonly Float32Array[], eye: vec3)` calls `prepare('shadows', ...)` with the provided light views.
2. This follows the same flow as `prepareView`, but only proceeds if `this.options.castShadows` is true.
3. The `pick` method is modified to skip processing plant groups that do not have shadow data (`!group.shadows`).

## Changing it
### Adjusting LOD calculation for shadows
1. Modify the `shadowCoarser` setting in `PlantFieldOptions` or the `shadowCoarser` parameter passed to `prepareShadows`.
2. Update the logic within `private pick` where `levels` is populated for shadows, specifically where `PlantGroups.shadowLevel` is called.

### Changing the distance-based plant thinning behavior
1. Modify the `THIN_STEPS` constant or the `drawDistance` in `PlantFieldOptions`.
2. Adjust the calculation inside `private share(distance: number)` to alter how the scaling factor `t` is derived or how the final value is clamped.

## Contracts & pitfalls
- The `PlantField` relies on `this.terrain.transform.modelMatrix` being correctly set for accurate distance calculations in `toLocal` and `pick`.
- The `prepare` method uses `PlantField.same` to prevent redundant batching; if the input parameters (`asked`) change subtly but result in the same visual outcome, the system might incorrectly skip updates.
- `set` invalidates the QuadTree (`this.tree = null`), forcing a rebuild on the next view preparation, which is an intentional performance trade-off.
- The `PlantBatch` instances are transient children of the terrain entity and must be correctly managed by the scene graph lifecycle.

## Configuration
No configuration.
