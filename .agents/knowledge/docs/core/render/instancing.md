# Instancing (`src/core/render/instancing.ts`)

This file manages the packing, calculation, and binding of per-instance data (like position, scale, and tint) for rendering multiple copies of a mesh in a single draw call.

## Look here to
- How to structure the 8 floats required for a single instance's data in a buffer.
- Where to find the attribute names ('a_instanceA', 'a_instanceB') used by shaders for instancing.
- How to calculate the bounding sphere that encompasses all instances based on their data.
- How to correctly set up WebGL attributes for instanced rendering using `gl.vertexAttribDivisor(loc, 1)`.
- How to revert attribute divisors back to per-vertex mode after instancing is complete.

## Not here
- The definition of the `Sphere` object used for bounding calculations ([core/render/instancing.ts](/src/core/render/instancing.md)).
- The specific shaders that read these instance attributes (e.g., `default.vert`, `shadow-caster.vert`).

## How it works
### Packing instance data
1. Call `packInstance(out, i, x, y, z, turn, width, height, tint, phase)` to write the 8 required floats for instance `i` into the `out` buffer array at offset `i * INSTANCE_FLOATS`.

### Calculating instance bounds
1. Call `instanceBounds(out, data, count, mesh)`:
    a. If `count` is zero or less, return `false`.
    b. Initialize min/max trackers for X, Y, Z, and `scale` to extreme values.
    c. Iterate from `i = 0` to `count - 1`, reading data from the `data` buffer using `i * INSTANCE_FLOATS`.
    d. Update min/max bounds and track the maximum absolute scale factor.
    e. Set `out.center` using the average of the min/max bounds.
    f. Set `out.radius` based on the spread of the bounds plus a factor derived from the base mesh's reach and the calculated `scale`.
    g. Return `true` if bounds were calculated.

### Binding instance attributes
1. Call `bindInstances(gl, program, buffer)`:
    a. Bind the provided `buffer` to `gl.ARRAY_BUFFER`.
    b. For each attribute name in `INSTANCE_ATTRIBUTES`, retrieve its location (`loc`) from the `program`.
    c. If the location is valid, enable the attribute array, set the pointer (stride is `INSTANCE_FLOATS * 4`, offset is `n * 16`), and crucially, set the divisor to `1` (`gl.vertexAttribDivisor(loc, 1)`).
    d. Return the array of attribute locations.

### Unbinding instance attributes
1. Call `unbindInstances(gl, locations)`:
    a. Iterate over the provided `locations`.
    b. For each location, set the divisor back to `0` and disable the vertex attribute array.

## Changing it
### Adjusting the data packed per instance
1. Modify the parameters accepted by `packInstance`.
2. Update the calculation logic within `packInstance` to map new parameters to the 8 float slots.
3. If the number of floats changes, update `INSTANCE_FLOATS` and `INSTANCE_ATTRIBUTES`.
4. Update the pointer calculation in `bindInstances` to reflect the new stride (`INSTANCE_FLOATS * 4`).

### Changing how instance bounds are calculated
1. Modify the logic inside `instanceBounds` to incorporate new data fields from the `data` buffer.
2. Adjust the initialization of `x0`, `y0`, `z0`, `x1`, `y1`, `z1`, and `scale` if the required data changes.
3. Verify that the final radius calculation correctly incorporates the new data influence.

## Contracts & pitfalls
- `packInstance` assumes the input `out` buffer has sufficient capacity for `i * INSTANCE_FLOATS` elements.
- `instanceBounds` relies on the base mesh's `reach` calculation being accurate for the scene context.
- `bindInstances` assumes the shader program (`program`) actually contains attributes matching `INSTANCE_ATTRIBUTES`. If an attribute is missing, `loc` will be negative, and the code handles this by skipping configuration for that attribute.
- `unbindInstances` must be called after `bindInstances` to restore standard per-vertex attribute behavior.

## Configuration
No configuration.
