# BuiltinTrees (`src/terrain/builtin-trees.ts`)

This file defines static methods for generating and merging predefined tree meshes (pine and broadleaf) used within the terrain system.

## Look here to
- How to merge multiple instances of a base mesh part into a single `MeshData`?
- What are the specific mesh components (trunk/crown) for 'pine' vs 'broadleaf' trees?
- How to generate the default set of `VegetationSpecies` for the 'grass' layer?
- Where is the logic for calculating transformed normals during mesh merging?

## Not here
- The definition of `VegetationSpecies` or `MeshPlacement` structures ([./terrain-vegetation.md]).
- The implementation details of `LathePrimitive` or `SpherePrimitive` ([primitives/lathe-primitive.md], [primitives/sphere-primitive.md]).
- The definition of `Color` or `MeshData` structures ([core/color.md], [core/mesh.md]).

## How it works
### Generating Tree Parts
1. Call `BuiltinTrees.parts(kind)`: This function initializes a base trunk (`LathePrimitive`) and conditionally creates a crown (either a `LathePrimitive` for 'pine' or a `SpherePrimitive` for 'broadleaf').
2. The trunk and crown primitives are then passed to `BuiltinTrees.merge` along with a single placement object to generate the final `MeshData` for each part.

### Generating Species Configuration
1. Call `BuiltinTrees.species(grass)`: This function first calls `BuiltinTrees.parts('pine')` and `BuiltinTrees.parts('broadleaf')` to obtain the necessary mesh data.
2. It then constructs and returns an array of `VegetationSpecies`, configuring the height ranges and associating the generated mesh parts with specific materials created via `BuiltinTrees.material`.

### Merging Mesh Parts
1. Call `BuiltinTrees.merge(part, places)`: This iterates over all provided `MeshPlacement` objects.
2. For each placement, it transforms the base mesh vertices and normals using the placement's `at`, `scale`, and `turn` values.
3. The transformed vertices, normals, and UVs are accumulated into new arrays (`v`, `n`, `uv`), and indices are offset based on the running count of vertices (`base`).
4. A new `MeshData` object is created from these accumulated arrays, and `providedNormals` is set to true.

## Changing it
### Adjusting Tree Geometry
1. Modify the hardcoded parameters within `BuiltinTrees.parts()` to change the base geometry of the trunk or crown primitives.
2. If changing the base primitive, ensure the corresponding `BuiltinTrees.merge` call uses the correct placement data structure.

### Changing Species Distribution
1. Modify the `heights`, `fade`, or `radius` values within the entries in `BuiltinTrees.species()` to alter where and how dense the trees appear in the terrain.
2. If changing the materials used for a species part, update the calls to `BuiltinTrees.material()` within `BuiltinTrees.species()`.

## Contracts & pitfalls
- The `BuiltinTrees.merge` function assumes that the input `part` mesh has corresponding `normals` and `uvs` arrays, falling back to `[0, 1, 0]` for normals if they are missing.
- The `BuiltinTrees.parts` function relies on the specific geometry definitions of `LathePrimitive` and `SpherePrimitive` to produce valid meshes.
- The `BuiltinTrees.species` function expects the `grass` layer index to be valid for terrain application.

## Configuration
No configuration.
