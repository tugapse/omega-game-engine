# TerrainCave (`src/terrain/terrain-cave.ts`)

This file defines the data structures and mathematical methods required to represent, calculate the shape of, and pack cave structures within a terrain system.

## Look here to
- How to generate a simple pit cave structure from ground data.
- Where to find the bounding box for a given `TerrainCave`.
- How to calculate the signed distance field for a point relative to a cave's air volume.
- What parameters control the roughness and mouth bumps of a cave.
- How to pack multiple caves into arrays for consumption by the ground shader.

## Not here
- The actual rendering or WebGL implementation of the cave mesh.
- The definition of the ground height used in `CaveShape.pit`.
- The logic for generating the initial `TerrainCave` structure (only shape calculation is here).

## How it works
### Generating a Pit Cave
1. Call `CaveShape.pit(x, z, radius, depth, ground, top)` to create a `TerrainCave` structure.
2. This function constructs two nodes: one at the top surface (`y: top + r`) and one at the floor (`y: ground - Math.max(depth, r * 0.5) + CAVE_FLOOR * r`).
3. It connects these two nodes with a single edge `[[0, 1]]`.

### Calculating Signed Distance
1. Call `CaveShape.distance(cave, x, y, z, depth)` to get the signed distance.
2. The function iterates over all `cave.edges` and uses `CaveShape.smoothMin` with `CaveShape.capsule` to find the minimum distance to all tunnel segments.
3. It then iterates over all nodes, using `CaveShape.capsule` (with zero length) to check the distance to the nodes themselves.
4. It applies modifications based on `cave.rough` (using `CaveShape.roughness`) and `cave.mouthRoughness` if the point is near the surface, incorporating noise via `CaveShape.mouthNoise`.
5. Finally, it applies depth-based roughness fading if `depth` is within the `ROUGH_FADE` range.

### Packing Caves for Shader
1. Call `CaveShape.pack(caves, box, max)` to prepare data for the ground shader.
2. The function iterates through input `caves`, filtering those whose bounds do not meet the input `box` using `CaveShape.boxesMeet`.
3. For each relevant cave, it calculates its mouth roughness and iterates through its edges and unlinked nodes.
4. It calls the internal `put` helper to populate the `a` (node A), `b` (node B), `group`, and `noise` arrays, incrementing the `count`.

## Changing it
### Adjusting Tunnel Shape Parameters
1. Modify the constant `CAVE_SQUASH` to change the ratio of tunnel height to width.
2. Ensure any dependent shader code (e.g., in `terrain.frag`) is updated to reflect the new `CAVE_SQUASH` value.
3. Review `CaveShape.capsule` to confirm the squash factor is applied correctly to the Y component during distance calculation.

### Modifying Roughness Falloff
1. Change the `ROUGH_FADE` array `[0.5, 3]` to alter the depth range over which wall roughness is applied.
2. If the visual effect needs to change, adjust the scaling factors within `CaveShape.roughness` or the noise application in `CaveShape.distance`.

## Contracts & pitfalls
- The `CaveShape.capsule` calculation assumes that the Y-axis displacement for the floor is correctly calculated relative to the node radii and `CAVE_FLOOR`.
- The `CaveShape.distance` function relies on `cave.seed` defaulting to 1 if unset for noise generation.
- The `CaveShape.pack` function assumes that the bounding box check (`CaveShape.boxesMeet`) is sufficient to cull shapes outside the area of interest.
- The `CaveShape.mouthRoughness` calculation depends on `MOUTH_SHARE` constants, which must be kept in sync with the logic in `CaveShape.distance`.

## Configuration
No configuration.
