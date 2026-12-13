# Instancing (`src/core/render/instancing.ts`)

This file provides utility functions for packing instance data, calculating the bounding sphere for a set of instances, and managing the binding and unbinding of instance attributes in WebGL2.

## Look here to
- How to pack the 8 floats (position, turn, scale, tint, phase) for a single mesh instance.
- What the required attribute names (`a_instanceA`, `a_instanceB`) are for instanced rendering.
- How to calculate the combined bounding sphere for multiple instances of a mesh.
- How to set up the WebGL program to read instance attributes from a buffer.
- How to clean up instance attribute bindings after rendering.

## Not here
- The definition of `Sphere` geometry: defined in [./culling.md](/src/core/render/culling.md).
- The specific shaders that use these attributes: mentioned as `default.vert` and `shadow-caster.vert` in comments.

## How it works
### Packing Instance Data
1. Call `packInstance` providing instance parameters (x, y, z, turn, width, height, tint, phase).
2. The function calculates the starting offset `k` based on the instance index `i` and `INSTANCE_FLOATS` (8).
3. It writes the 8 provided values sequentially into the `out` Float32Array starting at offset `k`.

### Calculating Instance Bounds
1. Call `instanceBounds` with the target `out` Sphere, the instance data `data`, the instance `count`, and the base `mesh` Sphere.
2. If `count` is zero or less, the function immediately returns `false`.
3. Initialize min/max bounds (x0/x1, y0/y1, z0/z1) to extreme values, and initialize `scale` to 0.
4. Iterate from `i = 0` to `count - 1`:
    a. Calculate offset `k = i * INSTANCE_FLOATS`.
    b. Update min/max bounds using position data (`data[k]` through `data[k+2]`).
    c. Update `scale` by taking the maximum absolute value of width (`data[k+4]`) and height (`data[k+5]`).
5. Set the center of `out` using the average of the calculated min/max bounds.
6. Set `out.radius` using the hypotenuse of the spread divided by 2, plus the base mesh reach scaled by `scale`.
7. Return `true` if instances were processed.

### Binding Instance Attributes
1. Call `bindInstances` providing the `gl` context, `program`, and the instance `buffer`.
2. The function binds the provided `buffer` to `gl.ARRAY_BUFFER`.
3. It iterates over `INSTANCE_ATTRIBUTES` (`a_instanceA`, `a_instanceB`).
4. For each attribute name, it retrieves the location using `gl.getAttribLocation`.
5. If the location is valid (>= 0):
    a. Enables the vertex attribute array.
    b. Sets the pointer: size 4 (floats), type FLOAT, normalized false, stride `INSTANCE_FLOATS * 4`, offset `n * 16`.
    c. Sets the divisor to 1, indicating data changes once per instance.
6. Returns an array of the attribute locations.

### Unbinding Instance Attributes
1. Call `unbindInstances` providing the `gl` context and the array of `locations` returned by `bindInstances`.
2. Iterate through the provided `locations`.
3. If a location is valid (>= 0):
    a. Sets the vertex attribute divisor back to 0 (per vertex).
    b. Disables the vertex attribute array.

## Changing it
### Modifying Instance Data Structure
1. Update `INSTANCE_FLOATS` if the number of instance properties changes.
2. Update `INSTANCE_ATTRIBUTES` if the names of the attributes change.
3. Modify `packInstance` to write the new data fields into the `out` array at the correct offsets.
4. Update `instanceBounds` to read the new data fields from the `data` array at the correct offsets.
5. Update `bindInstances` to ensure the `gl.vertexAttribPointer` stride and offset calculations correctly account for the new data size.

## Contracts & pitfalls
- The `packInstance` function assumes the input `out` array has sufficient capacity for `INSTANCE_FLOATS` elements per instance.
- `instanceBounds` relies on the input `data` array containing data structured exactly according to `INSTANCE_FLOATS` per instance.
- `bindInstances` assumes the provided `program` has attributes named exactly as listed in `INSTANCE_ATTRIBUTES`. If an attribute is missing, it returns a negative location, which `unbindInstances` handles by skipping.
- The stride calculation in `bindInstances` (`INSTANCE_FLOATS * 4`) assumes each float occupies 4 bytes, which is standard for `gl.FLOAT`.

## Configuration
No configuration.
