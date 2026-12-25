# CaveMesher (`src/terrain/cave-mesher.ts`)

This file contains the static methods for generating the 3D mesh representation of rock surfaces surrounding a cave, calculating terrain holes caused by caves, and generating a checksum for mesh invalidation.

## Look here to
- How to generate the `CaveMesh` for a specific `TerrainCave` given a `TerrainGrid`.
- What determines if a cave mesh needs to be recalculated based on terrain changes.
- How to determine if a terrain chunk is affected by any nearby caves.
- How to adjust the surface netting spacing when creating a mesh.

## Not here
- The definition of `TerrainGrid` or its methods like `heightAt` ([terrain/terrain-data.md]).
- The structure or definition of `TerrainCave` or `CaveBox` ([terrain/terrain-cave.md]).
- The overall system routing or component initialization ([index.md]).

## How it works
### Generating the rock surface mesh
1. Calculate the bounding box (`CaveShape.bounds`) of the input `cave`.
2. Determine the grid dimensions (`nx`, `nz`, `ny`) based on the bounding box and the provided `spacing`.
3. Calculate the `ground` array by sampling `grid.heightAt` across the X-Z plane, applying `CAVE_SURFACE_SINK`.
4. Populate the 3D `field` array, where each point stores a value derived from the maximum of the height difference and the distance to the cave boundary.
5. Iterate through cubes in the grid volume to find surface crossings (where `field` value changes sign).
6. For each crossing, calculate the interpolated vertex position (`sx`, `sy`, `sz`) along the edge.
7. Store the resulting vertex positions in `pos` and map them to indices in `cubeVertex`.
8. Iterate over grid edges, calculating the intersection point (`px`, `py`, `pz`) where the surface crosses the edge.
9. If the crossing point is on the ground side and not near a hole (`!nearHole`), generate a quad using the four surrounding cube vertices.
10. Remap the generated quad indices to unique vertex IDs (`remap`).
11. Calculate the final `positions`, `normals`, and `uvs` for the unique vertices, deriving normals using finite differences on the `rock` function.
12. Adjust the winding order of the final triangles to face outwards (air).

### Determining terrain holes in a chunk
1. Retrieve the specific terrain chunk (`c`) using the chunk indices (`cx`, `cz`).
2. Filter the input `caves` to find those whose bounding boxes meet the chunk's box (`near`).
3. If no caves are near, return `null`.
4. Determine the minimum and maximum grid indices (`i0` to `i1`, `j0` to `j1`) covered by the near caves.
5. Populate the `air` array by checking if the vertex at each grid point within the cave bounds is inside any cave (`inAir`).
6. Iterate over the interior grid cells defined by the cave bounds.
7. For each cell, check if all four corners and the cell center are in the air.
8. If the condition is met, set the corresponding entry in the `mask` to 1 (fully in air) or 2 (partially in air).

### Calculating ground checksum
1. Determine the grid spacing (`s`) from `grid.settings`.
2. Iterate over all grid points within the specified `box` bounds, stepping by `s`.
3. For each point, retrieve the height (`h`) from `grid.heightAt`.
4. Sum the height multiplied by a factor based on the iteration count (`k`).

## Changing it
### Adjusting mesh generation parameters
1. Modify the `spacing` parameter in the `CaveMesher.create` call to change the resolution of the surface netting.
2. If changing `spacing`, ensure that any downstream systems relying on the mesh resolution are updated to match the new scale.

### Modifying hole detection logic
1. Change the definition of `inAir` within `CaveMesher.holes` to alter how proximity to a cave is determined.
2. If changing the criteria, verify that the resulting `mask` values (1 vs 2) still correctly represent the intended state for chunk processing.

## Contracts & pitfalls
- The `field` calculation relies on `grid.heightAt` returning a value or `-Infinity` for missing terrain data.
- The quad generation logic assumes that the four surrounding cubes share a valid edge crossing, otherwise, the resulting mesh may have holes or artifacts.
- The final triangle winding order correction relies on the cross product of the edge vectors and the sum of the normals being negative to flip the winding.
- The `groundChecksum` calculation uses a specific, non-trivial weighting factor (`(1 + (k++ % 97) * 0.013)`) which must be preserved if the checksum is used for caching.

## Configuration
No configuration.
