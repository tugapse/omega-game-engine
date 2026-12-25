# ImpostorPlanes (`src/props/impostor/impostor-planes.ts`)

This file defines the geometric parameters and methods required to construct the mesh planes for an impostor representation of a prop.

## Look here to
- Determine the required dimensions (`radius`, `bottom`, `top`, `middle`) for a prop's impostor frame.
- Calculate the specific camera orientation (`Side`) for each view angle (side or top).
- Generate the `mat4` transformation matrix needed to project a photograph into clip space for a specific view.
- Create the final `PackedMeshData` structure representing all the impostor planes for a given variant row.

## Not here
- The definition of the mesh layout structure: found in [core/packed-mesh.md](/core/packed-mesh.md).
- The definition of the `PackedMeshData` type itself: found in [core/packed-mesh.md](/core/packed-mesh.md).

## How it works
### Calculating Impostor Frame
1. `ImpostorPlanes.frame(mesh)` iterates over all vertices in the input `mesh`'s position data.
2. It calculates the maximum radius, minimum bottom Y, maximum top Y, and the weighted average height (`middle`) based on the vertex positions.
3. It returns an `ImpostorFrame` containing these derived dimensions.

### Determining View Orientation
1. `ImpostorPlanes.side(view)` determines the camera axes (`right`, `up`, `facing`) for a given view index.
2. If `view` is `IMPOSTOR_SIDES` (the top view), it returns fixed axes.
3. Otherwise, it calculates axes based on the view angle derived from `view / IMPOSTOR_SIDES`.

### Generating Projection Matrix
1. `ImpostorPlanes.matrix(f, view)` first calls `ImpostorPlanes.extent(f, view)` to get scaled dimensions (`cy`, `w`, `h`).
2. It calculates a `depth` value based on the frame's dimensions.
3. It constructs the `mat4` by scaling the camera axes (`right`, `up`, `facing`) by the inverse of the dimensions (`w`, `h`, `depth`) and setting translation components.

### Building Impostor Mesh
1. `ImpostorPlanes.mesh(f, row, rows)` iterates from `view = 0` to `IMPOSTOR_VIEWS - 1`.
2. For each view, it determines the appropriate Y-height (`y`) based on whether it is the side view (`f.middle`) or a level plane view (`cy`).
3. It generates 4 vertices per view, calculating their 3D position using the view's axes and the scaled dimensions (`w`, `h`).
4. It populates the `vertices` and `indices` arrays according to `PROP_VERTEX_LAYOUT`.
5. Finally, it returns the complete structure via `PackedMeshData.fromInterleaved`.

## Changing it
### Adjusting the number of views
1. Change the constant `IMPOSTOR_SIDES` or `IMPOSTOR_VIEWS` at the top of the file.
2. Update any related logic in `ImpostorPlanes.side` or `ImpostorPlanes.mesh` that relies on these constants.

### Modifying how dimensions are calculated
1. Modify the loop logic inside `ImpostorPlanes.frame(mesh)` to change how `radius`, `bottom`, `top`, or `middle` are derived from `PackedMeshData`.

## Contracts & pitfalls
- The `ImpostorFrame` calculation assumes the prop's foot is at the origin when calculating bounds.
- The scaling factor `grow` in `ImpostorPlanes.extent` is dependent on `MARGIN` (0.04); changing `MARGIN` affects the resulting mesh size.
- The `matrix` function relies on `ImpostorPlanes.extent` providing valid non-zero dimensions (`w`, `h`) to avoid division by zero.
- The vertex data layout must strictly adhere to `PROP_VERTEX_LAYOUT` when calling `ImpostorPlanes.mesh`.

## Configuration
No configuration.
