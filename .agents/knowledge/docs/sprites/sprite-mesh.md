# SpriteMesh (`src/sprites/sprite-mesh.ts`)

This file defines the `SpriteMesh` class, which extends `MeshData` to represent a quad geometry used for sprites in the XY plane.

## Look here to
- how to create a new sprite mesh with custom dimensions and pivot point
- what the default UV coordinates are for a sprite mesh
- how to adjust the vertex positions based on the pivot point
- what the default indices are for rendering the quad

## Not here
- The definition of `MeshData` itself ([core/mesh.md]).
- The mathematical vector operations used ([gl-matrix]).

## How it works
### Constructing a SpriteMesh
1. The `SpriteMesh` constructor is called with optional `width`, `height`, and `pivot`.
2. Vertex coordinates (`x0`, `y0`, `x1`, `y1`) are calculated by offsetting the pivot point relative to the width and height.
3. Four vertices are created in the XY plane facing +Z.
4. A single normal vector `[0, 0, 1]` is used for all vertices.
5. UV coordinates are set: top-left is `[0, 1]` and bottom-right is `[1, 0]`.
6. The `super()` method of `MeshData` is called with the calculated vertices, normals, UVs, and the fixed index buffer `[0, 1, 2, 0, 2, 3]`.

## Changing it
### Changing the default quad shape
1. Modify the constructor signature in `src/sprites/sprite-mesh.ts` to accept custom geometry data instead of relying on width/height.
2. Update the `super()` call to pass in the new vertex/index data structure.

### Changing the default UV mapping
1. Modify the `uvs` array initialization within the `SpriteMesh` constructor in `src/sprites/sprite-mesh.ts`.
2. Ensure any consuming system that relies on the standard UV layout is updated if the mapping changes.

## Contracts & pitfalls
- The mesh is always constructed in the XY plane facing +Z.
- The default UV mapping assumes images are stored such that (0, 0) is top-left and (1, 1) is bottom-right, which is inverted in the default UV array `[[0, 1], [1, 1], [1, 0], [0, 0]]`.
- The pivot calculation assumes the pivot is defined relative to the bottom-left corner of the sprite area (0..1).

## Configuration
No configuration.
