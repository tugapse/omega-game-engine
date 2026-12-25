# PlantBatch (`src/terrain/plants/plant-batch.ts`)

This file implements `PlantBatch`, a renderer behaviour responsible for drawing instances of plants for a specific view or shadow pass at a given level of detail across the terrain.

## Look here to
- How to change the plant rendering behavior for shadow passes versus view passes.
- Where to modify how plant instances are packed into the `packed` buffer.
- How to adjust the bounding box calculation when adding plant data using `add`.
- How to determine the number of instances visible within view planes using `instancesWithin`.
- What to change if the plant rendering needs to adapt to a different level of detail.

## Not here
- The definition of the plant group structure: defined in [./plant-group.md](/terrain/plants/plant-group.md).
- The specific geometry data for the plant mesh: referenced from `group.levels[level]` in [core/mesh.md](/core/mesh.md).
- The structure of the instancing data layout: defined in [core/render/instancing.ts](/core/render/instancing.md).

## How it works
### Initialization and Setup
1. A `PlantBatch` is constructed, receiving a `BatchOwner`, `BatchUse` ('view' or 'shadows'), a `PlantGroup`, and a `level`.
2. The `mesh` is initialized using the geometry from `group.levels[level]`, and `group.dress(this, level)` is called to prepare the batch.
3. If `use` is 'view' and `group.impostor` exists, the `fade` property is set, with the `into` value determined by whether the current `level` is the last level.
4. `this.castShadows` is set to `true` if `use` is 'shadows'.

### Preparing for Rendering
1. `prepareView(planes, eye)` delegates the view preparation to the provided `owner.prepareView`.
2. `prepareShadows(views, eye)` delegates the shadow preparation to the provided `owner.prepareShadows`.

### Determining Visible Instances
1. `instancesWithin(planes)` transforms the view planes into model space using `this.parent.transform.modelMatrix`.
2. It iterates backward through `this.ends` and returns the `end` value of the first entry whose box is not `Containment.Outside` relative to the transformed planes.

### Batching and Drawing
1. `begin(total)` resets the batch state: `packed` buffer is resized if necessary based on `total * INSTANCE_FLOATS`, `filled` is set to 0, and `ends` is cleared.
2. `add(data, count, box)` appends plant data to `this.packed` starting at the current `this.filled * INSTANCE_FLOATS` offset, increments `this.filled`, updates the bounding box using `Boxes.include`, and records the cell's box and current filled count in `this.ends`.
3. `end()` checks if data exists (`this.filled` or `this.instanceTotal`). If so, it calculates the center and radius of the overall bounding box (`this.box`) and calls `this.setInstances(this.packed, this.filled, { center, radius })`.

## Changing it
### Changing Shadow Batch Behavior
1. Modify the constructor logic to alter when `this.castShadows` is set based on `use`.
2. If the shadow rendering needs to be visible, override `get shadowOnly()` to return `false` when `use === 'shadows'`.

### Adjusting Instance Data Size
1. Modify the calculation within `begin(total)` to change the buffer sizing factor (currently `1.25`).
2. If the structure of the data in `data` changes, update the logic in `add(data, count, box)` to correctly slice or interpret the input `data` array.

## Contracts & pitfalls
- The `BatchOwner` must correctly implement `prepareView` and `prepareShadows` for the batch to function.
- The `instancesWithin` logic relies on `this.ends` being populated correctly by `add` in reverse order to find the correct cutoff point.
- The `end()` method relies on `this.box` accurately reflecting the union of all added boxes via `Boxes.include`.
- The `shadowOnly` getter must return `true` when `use === 'shadows'` because shadows are never seen.

## Configuration
No configuration.
