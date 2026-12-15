# TerrainCave (`src/terrain/terrain-cave.ts`)

This file defines the data structures and algorithms necessary to model, calculate the surface mesh of, and determine the interaction of caves within a terrain grid.

## Look here to
- How to generate a pit cave structure given ground height and dimensions.
- What determines if two caves overlap in the XZ plane for proximity checks.
- How to calculate the signed distance from a point to the cave's air volume, incorporating roughness.
- How to generate the mesh representing the rock surface surrounding a cave.
- What data is needed for the ground shader to cut out cave air from hole edges.
- How to generate a checksum to detect when the underlying terrain requires a cave mesh recalculation.

## Not here
- The definition of the `TerrainGrid` structure itself ([terrain/terrain-data.md](/src/terrain/terrain-data.md)).
- The overall system entry points or module registration ([index.md](/index.md)).

## How it works
### Generating a Pit Cave
1. Call `pitCave(x, z, radius, depth, ground, top)` to create a `TerrainCave` structure.
2. The function calculates two nodes: one at the top surface (`top + r`) and one at the floor (`ground - Math.max(depth, r * 0.5) + CAVE_FLOOR * r`).
3. An edge is created between these two nodes.

### Calculating Cave Distance
1. Call `caveDistance(cave, x, y, z, depth)` to get the signed distance.
2. Initialize distance `d` to `Infinity`.
3. Iterate over all `cave.edges`: calculate distance using `capsule(a, b, x, y, z)` and update `d` using `smoothMin`.
4. Iterate over all `cave.nodes`: if the node is not linked by an edge, calculate distance using `capsule(n, n, x, y, z)` and update `d` using `smoothMin`.
5. Apply mouth roughness modification if `mouthRoughness(cave)` is positive and `d` is close to the mouth influence.
6. Apply wall roughness modification if `roughness(cave)` is positive and the `depth` is within `ROUGH_FADE`.

### Generating Cave Mesh
1. Call `caveMesh(grid, cave, spacing)` to generate the mesh.
2. Determine the bounding box using `caveBounds(cave)`.
3. Calculate the ground height profile (`ground`) across the area, incorporating `CAVE_SURFACE_SINK`.
4. Populate a 3D field (`field`) where each point stores the maximum of (Y - GroundHeight) and (-caveDistance(...)).
5. Iterate through cubes, finding vertices where the sign of the field changes (inside/outside).
6. For each crossing, calculate the intersection point (`px, py, pz`) using linear interpolation based on the field values.
7. Check if the intersection point is on the ground side and not near a hole using `groundSide` and `nearHole`.
8. Collect vertices and generate indices by creating quads across shared edges, ensuring correct winding order.
9. Remap vertices and calculate normals based on the slope of the `rock` function.

### Calculating Cave Shapes for Ground Shader
1. Call `caveShapes(caves, box, max)` to gather data for the ground shader.
2. Iterate through input `caves` that overlap the provided `box` using `boxesMeetXZ`.
3. For each cave, iterate over its edges and nodes, calling `put` to store node data (`a`, `b`), group ID (`group`), and noise parameters (`noise`).

## Changing it
### Adjusting Tunnel Shape Parameters
1. Modify the constant `CAVE_FLOOR` to change the height of the tunnel floor relative to its radius.
2. Modify `CAVE_SQUASH` to alter the aspect ratio of the tunnel cross-section.
3. Update `CAVE_BLEND` if the blending factor between nodes needs adjustment.

### Modifying Rough Wall Behavior
1. Change the `ROUGH_FADE` array to alter the depth range over which wall roughness is applied.
2. Adjust the factor `0.3` in the `roughness` function to change the maximum displacement caused by roughness.

### Changing Cave Mesh Generation Resolution
1. Modify the `spacing` argument when calling `caveMesh` to change the sampling density of the surface netting.
2. Adjust the `pad` calculation within `caveMesh` if the buffer zone around the bounding box needs modification.

## Contracts & pitfalls
- `caveDistance` relies on `cave.nodes` and `cave.edges` being consistent; null nodes/edges will cause skips in the loop.
- `caveMesh` assumes `grid.heightAt` and `grid.holeAt` provide reliable data within the bounding box; missing data defaults to `-Infinity` or `0`.
- `caveShapes` relies on `boxesMeetXZ` correctly filtering caves; if this fails, the ground shader might miss necessary cuts.
- The winding order logic in `caveMesh` uses the cross product against the normal sum to ensure the mesh faces outward (into the air).
- The `groundChecksum` calculation is sensitive to the grid spacing (`s`) and the specific weighting factor `(1 + (k++ % 97) * 0.013)`.

## Configuration
No configuration.
