# PlantCells (`src/terrain/plants/plant-cells.ts`)

This file is responsible for dividing a collection of packed plant instances into discrete square cells based on spatial coordinates, calculating bounding boxes and ordering plants within those cells.

## Look here to
- How to calculate the bounding box for a `PlantCell` given a list of plants.
- Where to find the fixed size (`PLANT_CELL`) used for spatial division.
- How the internal random ordering of plants within a cell is determined.
- How to process a list of `PackedPlant` instances into `PlantCell` structures.

## Not here
- The definition of `PlantGroup` or `PlantGroups` logic ([./plant-group.md]).
- The structure of the instance data (`Float32Array`) used in `PackedPlant` ([core/render/instancing.md]).
- The definition of the spatial bounding box structure (`Box`) ([core/spatial.md]).

## How it works
### Cutting plants into cells
1. Iterate over all input `PackedPlant` instances, using the plant's X and Z coordinates divided by `PLANT_CELL` to determine the cell key (`key`).
2. Group the plant data (`data`) by this cell key and by its `PlantGroup` into the `byCell` Map structure.
3. Iterate over the values of `byCell` (each representing a set of plants in one cell).
4. For each cell, initialize an empty `Boxes.empty()` bounding box and an empty list for parts.
5. Iterate over the groups within the cell:
    a. Retrieve or calculate the `reach` for the `PlantGroup` using `PlantGroups.reach(group)`.
    b. Sort the plant data lists using `PlantCells.order(a) - PlantCells.order(b)`.
    c. Create a new `Float32Array` for the cell's parts data.
    d. Iterate through the sorted plant data, setting the data into the array and expanding the cell's `box` based on the plant's position and calculated sway (`d`).
    e. Record the resulting part structure (`{ group, data, count }`).
6. Construct and return a `PlantCell` object for the cell, assigning a unique ID using `lastId`.

## Changing it
### Adjusting Cell Size
1. Modify the constant `PLANT_CELL` in `src/terrain/plants/plant-cells.ts`.
2. Update any downstream systems that rely on the spatial resolution defined by `PLANT_CELL`.

### Modifying Plant Sway Calculation
1. Change the constant `SWAY` in `src/terrain/plants/plant-cells.ts`.
2. Verify that the bounding box expansion logic within `PlantCells.cut` correctly incorporates the new `SWAY` value.

## Contracts & pitfalls
- The `PlantCells.cut` method assumes that the input `PackedPlant` data contains coordinates at indices 0 (X), 2 (Z), 4 (Y), and 5 (Y/Z component for sway calculation).
- The internal ordering relies on the deterministic calculation in `PlantCells.order`, which uses sine functions on X and Z coordinates.
- The `id` assigned to a `PlantCell` is managed by a global counter (`lastId`) and must be unique across all calls to `PlantCells.cut`.
- The cell bounding box (`box`) is calculated by expanding around each plant's position using the `reach` and `SWAY` factors.

## Configuration
No configuration.
