# PlaneValues (`physics/rapier2d/plane-values.ts`)

This file provides static utility methods for converting between standard 3D vector/quaternion representations and the 2D plane representation used by the physics engine, specifically handling Z-depth and Z-axis rotation.

## Look here to
- how to extract the 2D (x, y) coordinates from an array-like input vector.
- how to convert a quaternion representing a rotation to an angle around the Z-axis.
- how to create a quaternion representing a rotation of a specific angle around Z.
- how to set a 3D point structure using X, Y, and a specific Z depth.

## Not here
- The overall physics simulation loop: handled by [engine.md](/engine.md).

## How it works
### Vector Extraction
1. Call `PlaneValues.vector(a)`: Takes an array-like input `a` and returns an object `{ x: a[0], y: a[1] }`, extracting the first two elements as X and Y.

### Angle Calculation from Quaternion
1. Call `PlaneValues.angle(q)`: Takes an array-like quaternion `q` and calculates the Z-axis rotation angle in radians using `2 * Math.atan2(q[2], q[3])`.

### Quaternion Creation from Angle
1. Call `PlaneValues.rotation(angle, out)`: Takes an angle in radians and returns a quaternion `quat` representing that rotation around Z, using `quat.set(out, 0, 0, Math.sin(angle / 2), Math.cos(angle / 2))`.

### Point Construction
1. Call `PlaneValues.point(x, y, z, out)`: Takes coordinates X, Y, and depth Z, and sets the output vector `out` to `{ x, y, z }` using `vec3.set(out, x, y, z)`.

## Changing it
### Adjusting Z-axis Rotation Logic
1. Modify `PlaneValues.angle(q)` if the definition of Z-axis rotation extraction needs to change.
2. Verify that the resulting angle is correctly used by the system consuming this value.

### Modifying Point Depth Handling
1. Change the logic within `PlaneValues.point(x, y, z, out)` if the depth `z` should be treated differently (e.g., clamped, transformed) before being stored in the `vec3`.

## Contracts & pitfalls
- The `vector` method assumes the input array-like structure has at least two elements (`a[0]` and `a[1]`).
- The `angle` method specifically extracts rotation around Z; rotations around X or Y are dropped by this calculation.
- The `rotation` method constructs a quaternion assuming the rotation is purely around the Z-axis (X and Y components of the quaternion are zero).

## Configuration
No configuration.
