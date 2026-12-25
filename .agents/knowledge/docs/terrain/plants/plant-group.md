# PlantGroup (`src/terrain/plants/plant-group.ts`)

This file defines the structure (`PlantGroup`) and static methods (`PlantGroups`) for managing the levels of detail and rendering properties of plant looks.

## Look here to
- How to determine the correct level of detail for a plant at a specific distance.
- How to calculate the maximum rendering reach of a plant look.
- How to generate the list of required LOD levels for a range between a near and far distance.
- What the structure of a `PlantGroup` object must contain for rendering.

## Not here
- The specific rendering logic applied to a mesh at a given LOD: handled by `InstancedMeshRendererBehaviour` ([behaviours/renderer/instanced-mesh-renderer-behaviour.md]).
- The definition of a single mesh's properties: found in `MeshData` ([core/mesh.md]).
- The geometric calculations for visibility: handled by `Culling` ([core/render/culling.ts]).

## How it works
### Determining LOD Level at Distance
1. Call `PlantGroups.levelAt(g, distance, coarser)`:
    a. Determine `last` LOD index based on whether `g.impostor` exists.
    b. Iterate through `g.distances` to find the first level where `distance` is greater than or equal to the distance threshold.
    c. Return the incremented level index, clamped by `last` and adjusted by `coarser`.

### Calculating Shadow LOD
1. Call `PlantGroups.shadowLevel(g, distance, coarser)`:
    a. Check if `g.impostor` exists AND if `distance` is greater than or equal to `g.impostor.start`.
    b. If true, return the last level index (`g.levels.length - 1`).
    c. Otherwise, call `PlantGroups.levelAt(g, distance, coarser)`.

### Generating LOD Levels for a Range
1. Call `PlantGroups.levels(g, near, far, out)`:
    a. Check if `g.impostor` is null OR if `near` is less than `o.end`. If true, push the result of `PlantGroups.levelAt(g, near)` into `out`.
    b. Check if `g.impostor` exists AND if `far` is greater than `o.start`. If true, push the last level index (`g.levels.length - 1`) into `out`.
    c. Return the populated `out` array.

### Calculating Plant Reach
1. Call `PlantGroups.reach(g)`:
    a. Initialize `reach` to 0.
    b. Iterate over every `mesh` in `g.levels`.
    c. Calculate the local sphere `s` for the mesh using `Culling.localSphere(mesh)`.
    d. If `s` exists, update `reach` to the maximum of its current value and the distance from the sphere's center plus its radius.
    e. Return the final `reach`.

## Changing it
### Adjusting LOD calculation behavior
1. Modify `PlantGroups.levelAt` to change how `last` is calculated (e.g., changing the divisor for the impostor check).
2. If the change affects how LODs are determined for shadows, also review `PlantGroups.shadowLevel`.

### Modifying how LOD levels are generated for a range
1. Change the logic within `PlantGroups.levels` to alter the conditions for adding the near or far LOD levels.
2. Ensure that any consumer relying on the resulting `out` array correctly handles the modified boundary conditions.

## Contracts & pitfalls
- `PlantGroup.levels` relies on `g.distances` being monotonically increasing for correct LOD selection.
- `PlantGroups.levelAt` assumes that if `g.impostor` is present, the last two levels (`g.levels.length - 1` and `g.levels.length - 2`) are related to the impostor transition.
- `PlantGroups.reach` relies on `Culling.localSphere` returning a valid sphere for every mesh in `g.levels` to calculate reach accurately.

## Configuration
No configuration.
