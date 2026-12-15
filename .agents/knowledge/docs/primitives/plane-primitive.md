# PlanePrimitive (`src/primitives/plane-primitive.ts`)

This file defines `PlanePrimitive`, a class that generates a procedurally defined, square plane mesh centered at the origin, lying on the XZ-plane.

## Look here to
- How to change the default plane size or position.
- How to adjust the vertex density (resolution) of the generated plane.
- Where to modify the triangulation logic for the plane's triangles.
- How to instantiate a plane primitive from pre-existing mesh data.

## Not here
- The definition of `MeshData` or its base properties ([core/mesh.md](/core/mesh.md)).
- The specific vector math functions used (`vec2`, `vec3` from `gl-matrix`).

## How it works
### Creating a plane mesh
1. The `PlanePrimitive` constructor is called with an optional `resolution` (defaulting to 1).
2. The `resolution` is sanitized to be an integer $\ge 1$.
3. Vertices, normals, UVs, and indices arrays are initialized.
4. Nested loops iterate from $i=0$ to `resolution` and $j=0$ to `resolution` to populate `vertices`, `normals`, and `uvs` based on the calculated grid coordinates (centered at origin, lying on XZ-plane).
5. Nested loops iterate from $i=0$ to `resolution-1` and $j=0$ to `resolution-1` to populate `indices` by defining two triangles per grid cell using calculated base indices.
6. `super(vertices, normals, uvs, indices)` is called to finalize the mesh data.

### Instantiating from data
1. `PlanePrimitive.instanciate()` is called, which currently returns a new, default `PlanePrimitive` instance, ignoring any provided mesh data arrays.

## Changing it
### Changing the plane resolution
1. Modify the default value or the logic within the `constructor`'s `resolution = Math.max(1, Math.floor(resolution));` line.
2. If changing the default, ensure any calling code that relies on the default behavior is updated.

### Modifying plane geometry or orientation
1. Adjust the calculation of `x`, `z`, `halfSize`, or `segmentSize` within the `constructor` to change the plane's dimensions or centering.
2. Update `normals.push(vec3.fromValues(0.0, 1.0, 0.0));` if the plane's up direction needs to change from the Y-axis.

## Contracts & pitfalls
- The plane is strictly generated on the XZ-plane (Y=0.0).
- The `instanciate` static method currently ignores input data and always creates a default plane; this behavior must be addressed if external data loading is expected.
- The resolution must be an integer $\ge 1$ to prevent array generation errors.

## Configuration
No configuration.
