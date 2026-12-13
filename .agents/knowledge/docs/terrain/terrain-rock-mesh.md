# Rock Mesh Generation (`src/terrain/terrain-rock-mesh.ts`)

This file is responsible for procedurally generating 3D mesh data representing rocks, starting from an icosphere and modifying it using noise functions to create lumps and chips, before flattening the base.

## Look here to
- modify the parameters defining the rock's shape (e.g., `lumps`, `chips`, `flatBottom`)
- change the base geometry from an icosphere to something else
- adjust how the noise functions influence the rock's shape
- control the level of detail for the generated rock mesh
- alter the final scaling and positioning of the rock within its unit space
- generate multiple variations of a rock from a single shape definition

## Not here
- The definition of `MeshData` structure: found in [core/mesh.md](/core/mesh.md).
- The implementation of 3D noise functions: found in `./terrain-rules`.

## How it works
### Generating the base icosphere
1. `icosphere(detail)` is called to generate the initial set of points and triangular faces based on the requested `detail`.
2. The function iteratively subdivides the faces based on the `detail` parameter, creating new points at the midpoints of edges.

### Applying noise deformation and scaling
1. `rockMesh(shape)` is called, which merges provided `shape` parameters onto `DEFAULT_ROCK`.
2. The initial `points` from `icosphere` are mapped over to create `moved` points.
3. For each point, `noise3D` is called twice (once for `lump` and once for `chip`) using coordinates derived from the point and the rock's `seed` to calculate displacement factors.
4. The radius `r` is calculated based on `lumps` and `chips` parameters, and the point is scaled by `r`.
5. The bottom is flattened by setting the Y-coordinate to `cut`, where `cut` is derived from `s.flatBottom`.
6. The resulting points are normalized and scaled into the rock unit space (width and height are calculated based on the extent of the moved points).

### Creating the final MeshData
1. If `s.faceted` is true, each face is treated as having unique corners and normals, creating hard edges.
2. If `s.faceted` is false, shared corners are used, and each vertex normal is calculated as the mean of the normals of the faces it belongs to, creating smooth surfaces.
3. The final vertex (`v`), normal (`n`), UV (`uv`), and index (`idx`) arrays are assembled into a `MeshData` object.

### Generating multiple rock variants
1. `rockVariants(count, shape)` iterates `count` times.
2. In each iteration, it calls `rockMesh`, incrementing the `seed` by 13 from the base seed to ensure distinct geometry.

## Changing it
### Modifying rock shape parameters
1. Update the `RockShape` interface or `DEFAULT_ROCK` constant in this file.
2. If the change affects how noise is interpreted, ensure the `noise3D` calls within `rockMesh` are adjusted accordingly.
3. If the change requires new input validation, add checks before calling `icosphere` or `rockMesh`.

### Changing the base geometry
1. Replace the call to `icosphere(s.detail)` within `rockMesh` with a function that generates a different base geometry (e.g., a sphere or a cube).
2. Ensure the new geometry provides points and faces compatible with the subsequent noise deformation logic.

## Contracts & pitfalls
- The `icosphere` function limits its subdivision depth to a maximum of 4, regardless of the `detail` input if `detail` exceeds 4.
- The rock is always scaled to fit within a unit space where the bottom rests at $y=0$.
- The `flatBottom` parameter must be between 0 and 1 to control the cut; values outside this range are clamped.
- When `faceted` is false, the calculation of vertex normals relies on the sum of face normals; this assumes faces are not co-planar in a way that causes zero-length normal vectors.

## Configuration
No configuration.
