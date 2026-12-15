# Rock Mesh Generation (`src/terrain/terrain-rock-mesh.ts`)

This file is responsible for procedurally generating 3D mesh data representing rocks, starting from an icosphere base and modifying it using 3D noise functions.

## Look here to
- How to adjust the level of detail (subdivisions) for the base icosphere?
- Where to change the noise parameters (`lumps`, `chips`) that deform the rock shape?
- How to control the flatness of the rock's base plane (`flatBottom`)?
- How to generate multiple, unique rock variants from a single shape definition?
- How to switch between faceted (hard-edged) and smooth (rounded) mesh rendering?

## Not here
- The definition of `MeshData` structure: found in [core/mesh.md](/core/mesh.md).
- The implementation of the 3D noise function: found in ./terrain-rules.ts.

## How it works
### Generating a single rock mesh
1. `rockMesh` is called with optional `shape` parameters, merging them with `DEFAULT_ROCK`.
2. `icosphere(s.detail)` generates the initial vertices (`points`) and triangular faces (`faces`) of a subdivided sphere.
3. The initial points are displaced by applying two noise functions (`lump` and `chip`) based on the rock's `seed` and shape parameters, resulting in `moved` vertices.
4. The `moved` vertices are clamped at the bottom based on `s.flatBottom` and then scaled/translated to fit within a unit bounding box (width `w`, height `h`).
5. If `s.faceted` is true, the mesh is built by creating unique vertices and normals for every triangle.
6. If `s.faceted` is false, shared vertices are used, and normals are calculated as the average of the normals of all faces sharing that vertex.
7. A `MeshData` object is constructed and returned.

### Generating multiple rock variants
1. `rockVariants` is called with a `count` and optional base `shape`.
2. It determines a base seed, and then iterates `count` times, calling `rockMesh` for each iteration, incrementing the seed by 13 each time to ensure uniqueness.

## Changing it
### Adjusting the base icosphere detail
1. Modify the `detail` property within the `RockShape` interface or `DEFAULT_ROCK`.
2. Ensure the value passed to `icosphere()` respects the internal limit of 4 subdivisions.

### Modifying noise deformation
1. Change `lumps` or `chips` in `RockShape` to alter the magnitude of the noise displacement.
2. Adjust the noise function inputs (e.g., `1.6` or `4.3`) within the `moved` calculation inside `rockMesh` to change the spatial frequency of the noise.

### Changing the base plane cut
1. Modify the `flatBottom` value in `RockShape` to change the vertical position where the mesh is truncated.

## Contracts & pitfalls
- The `icosphere` function internally limits subdivision to a maximum of 4, regardless of the requested `detail`.
- The scaling and translation logic in `rockMesh` assumes the resulting rock should fit within a unit volume defined by `w` and `h`.
- The calculation of normals in the non-faceted path relies on the sum of face normals; this can lead to smoother, less defined edges than the faceted path.
- The `rockVariants` function uses a fixed increment of 13 when generating sequential seeds.

## Configuration
No configuration.
