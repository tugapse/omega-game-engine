# TerrainCave (`src/terrain/terrain-cave.ts`)

This file defines the data structures and algorithms for representing, calculating the distance field of, and generating the mesh for caves carved into a terrain.

## Look here to
- How to calculate the distance from a point to the air carved by a cave (`caveDistance`).
- What data structure defines a cave, including its nodes and tunnels (`TerrainCave`).
- How to generate the mesh representing the rock surface around a cave (`caveMesh`).
- How to determine if two cave bounding boxes overlap in the XZ plane (`boxesMeetXZ`).
- What parameters control the roughness and mouth bumps of a cave (`mouthRoughness`, `roughness`).

## Not here
- The definition of the base terrain data structure (`TerrainGrid` from `./terrain-data`).
- The logic for determining if a cell's ground is in the air within a chunk (`caveHoles`).
- The maximum number of cave shapes passed to the ground shader (`MAX_CAVE_SHAPES`).

## How it works
### Generating a Pit Cave
1. Call `pitCave(x, z, radius, depth, ground, top)` to create a `TerrainCave` structure.
2. This function constructs a cave with two nodes: one at the surface (`top + r`) and one at the floor (`ground - Math.max(depth, r * 0.5) + CAVE_FLOOR * r`).
3. An edge is created between these two nodes.

### Calculating Cave Distance Field
1. Call `caveDistance(cave, x, y, z, depth)` to get the signed distance.
2. The distance `d` is initialized to `Infinity`.
3. Iterate over all `cave.edges`: update `d` using `smoothMin` with the distance from the point to the capsule defined by the edge, blended with `CAVE_BLEND`.
4. Iterate over all nodes: if a node is not part of an edge, update `d` using `smoothMin` with the distance to the node's sphere, blended with `CAVE_BLEND`.
5. Apply mouth roughness modification if `mouthRoughness(cave)` is positive and `d` is within a threshold.
6. Apply rough wall bumps modification if `roughness(cave)` is positive and the point is below the ground within the `ROUGH_FADE` range.

### Generating Cave Mesh
1. Call `caveMesh(grid, cave, spacing)` to generate the mesh.
2. Determine the bounding box using `caveBounds(cave)`.
3. Calculate the ground height (`ground`) across the grid columns within the box, sinking it by `CAVE_SURFACE_SINK`.
4. Populate the field array (`field`) by calculating `Math.max(y - g, -caveDistance(cave, x, y, z, g + CAVE_SURFACE_SINK - y))` for every point, where `g` is the ground height.
5. Iterate over cubes to find vertices where the field transitions from inside to outside (i.e., `inside` count is not 0 or 8).
6. Calculate the position of the vertex by averaging the edge crossings (`sx/count`, `sy/count`, `sz/count`).
7. Iterate over grid edges to generate quads where the field transitions from inside to outside.
8. Remap the generated vertices to create the final `positions`, `normals`, and `uvs` arrays.
9. Construct the final `indices` array, ensuring the winding order faces away from the cave's air.

## Changing it
### Adjusting Cave Wall Roughness
1. Modify the `rough` property on a `TerrainCave` instance.
2. This affects the output of `roughness(cave)` and `mouthRoughness(cave)`.
3. Ensure any consuming system (e.g., the ground shader logic) correctly reads the `rough` value from the cave.

### Changing Tunnel Geometry Constants
1. Modify `CAVE_BLEND`, `CAVE_FLOOR`, or `CAVE_SQUASH`.
2. These constants directly influence the `capsule` distance calculation used in `caveDistance`.
3. Update `terrain.frag` if the change requires synchronization with the shader logic.

### Modifying Pit Cave Generation
1. Change the logic inside `pitCave` to alter the node positions or edge connections.
2. If the resulting geometry is expected to interact with the ground shader, verify the new geometry respects the `CAVE_SURFACE_SINK` contract.

## Contracts & pitfalls
- The `caveDistance` function relies on `depth` being the ground height minus the point's Y coordinate for accurate roughness calculations.
- The `caveMesh` generation assumes that the ground surface is defined by `grid.heightAt(x, z)` and that the rock surface must be kept over holes (`nearHole` check).
- The winding order in `caveMesh` is explicitly calculated to face away from the cave's air; modifying this logic without understanding the normal calculation will invert the mesh.
- The `caveShapes` function relies on `caveDistance` and `mouthRoughness` agreeing on the parameters (mouth bumps, seed) for consistency between the mesh and the ground shader.

## Configuration
No configuration.
