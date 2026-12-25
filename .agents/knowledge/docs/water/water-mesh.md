# WaterMesh (`src/water/water-mesh.ts`)

This file defines the `WaterMesh` class, which is a specialized mesh structure used to represent a square sheet of water, pre-calculating vertices, normals, and indices based on a specified division level.

## Look here to
- Determine the appropriate mesh division level given a water size and shortest wave length.
- Understand how to instantiate or retrieve a shared `WaterMesh` instance for a specific division count.
- Find the base mesh structure used for water surfaces.
- Modify the fixed division levels available for water meshes.

## Not here
- The underlying mathematical vector operations: handled by `gl-matrix` (vec2, vec3).
- The general definition of a mesh structure: provided by `core/mesh.md` (`MeshData`).
- The logic for how water waves are actually calculated or deformed: this file only provides the static mesh structure.

## How it works
### Creating a WaterMesh instance
1. `WaterMesh` is instantiated with a `divisions` number, setting up vertices, normals, and UVs for a square grid.
2. The constructor iterates to populate `this.vertices`, `this.normals`, and `this.uvs` based on the `divisions` count.
3. A second loop populates `this.indices` to define the triangular faces of the mesh.
4. `calculateTangentsAndBitangents` is overridden to do nothing, indicating no special tangent calculation is needed for this mesh type.

### Retrieving or calculating mesh divisions
1. `WaterMesh.of(divisions)` checks the global `meshes` Map to see if a mesh for the given `divisions` exists; if not, it creates and stores a new one.
2. `WaterMesh.divisionsFor(size, shortest)` calculates the required division level by determining the necessary resolution based on `size` and `shortest`, then selects the smallest available division from `DIVISIONS` that meets or exceeds the requirement, falling back to the maximum division if none suffice.

## Changing it
### Adjusting the available mesh resolutions
1. Modify the `DIVISIONS` array in `src/water/water-mesh.ts` to include or remove supported division counts.
2. If new divisions are added, ensure they are compatible with the limits of 16-bit indices mentioned in the comment.

### Changing the wave resolution factor
1. Modify the `PER_WAVE` constant in `src/water/water-mesh.ts` to change how many vertices are used per wave cycle.
2. This change will affect the output of `WaterMesh.divisionsFor` as it is used in the calculation.

## Contracts & pitfalls
- The `WaterMesh` relies on `MeshData` from `core/mesh.ts` to manage its buffer data.
- The `DIVISIONS` array dictates the supported mesh resolutions; any value outside this array requires using the fallback logic in `divisionsFor`.
- The mesh is constructed assuming a 1x1m square area centered at (0, 0, 0) in local space.
- `calculateTangentsAndBitangents` is explicitly overridden to be a no-op, meaning tangent generation is not part of this mesh's pipeline.

## Configuration
No configuration.
