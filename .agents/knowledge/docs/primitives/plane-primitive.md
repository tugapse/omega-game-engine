# PlanePrimitive (`src/primitives/plane-primitive.ts`)

This file defines the `PlanePrimitive` class, which generates a procedurally defined, square mesh representing a plane lying on the XZ-plane.

## Look here to
- How to adjust the resolution of the generated plane mesh?
- Where is the logic for generating the vertices, normals, and UVs for the plane?
- How to instantiate a `PlanePrimitive` using the factory method?
- What are the default geometric properties (like center and orientation) of the plane?

## Not here
- The base structure for mesh data: defined in `core/mesh.md`.
- Instantiation via JSON data: handled by the `instanciate` factory method, which relies on external JSON data.

## How it works
### Creating a PlanePrimitive
1. The `constructor` is called with an optional `resolution` (defaulting to 1).
2. `resolution` is clamped to be an integer $\ge 1$.
3. Vertices, normals, UVs, and indices arrays are initialized.
4. Nested loops iterate from $i=0$ to `resolution` and $j=0$ to `resolution` to populate `vertices`, `normals`, and `uvs` based on the resolution and segment size (1.0).
5. A second set of nested loops iterates from $i=0$ to `resolution-1` and $j=0$ to `resolution-1` to generate triangle indices.
6. The `super()` method of `MeshData` is called with the generated arrays to finalize the primitive.

## Changing it
### Changing the Plane's Orientation or Position
1. Modify the hardcoded values for the plane's center or orientation within the `constructor`. Currently, the plane is centered at (0,0,0) and lies on the XZ-plane (normal is (0, 1, 0)).
2. Update the `vec3.fromValues` calls in the vertex generation loop to reflect the new offset or rotation logic.

### Changing the Mesh Generation Logic
1. Modify the loop bounds or the calculation of `x`, `z` within the vertex generation loops to change the plane's size or coordinate system mapping.
2. Adjust the index calculation logic in the second set of loops if the triangle winding order or connectivity needs to change.

## Contracts & pitfalls
- The plane is always centered at the origin (0,0,0) and lies on the XZ-plane by default.
- The `resolution` must be $\ge 1$; the constructor enforces this by using `Math.max(1, Math.floor(resolution))`.
- The `instanciate` factory method returns a new `PlanePrimitive` instance without using the provided arguments, implying that data must be loaded externally via JSON.

## Configuration
No configuration.
