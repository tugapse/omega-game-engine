# Instancing (`src/core/render/instancing.ts`)

This file defines the data structures and static methods required to manage and render multiple copies (instances) of a mesh using GPU instancing techniques.

## Look here to
- How do I define the layout for full instancing data (`FULL_INSTANCES`)?
- Where is the logic to calculate the bounding sphere for a set of instances (`Instancing.bounds`)?
- How do I configure a shader program to read instance data from a specific buffer (`Instancing.bind`)?
- What is the difference between `COMPACT_INSTANCES` and `FULL_INSTANCES`?
- How should I clean up instancing attribute bindings after rendering (`Instancing.unbind`)?

## Not here
- The definition of the base mesh's bounding sphere (`Sphere` type, used in `Instancing.bounds`).
- The structure of the mesh data itself (`SharedMeshBuffers`).
- The specific shader programs that utilize instancing (e.g., `default.vert`, `shadow-caster.vert`).

## How it works
### Packing Instance Data
1. Call `Instancing.pack(out, i, x, y, z, turn, width, height, tint, phase)` to write the instance data for instance `i` into the provided `out` Float32Array.
2. The data is laid out sequentially: position (3 floats), turn (1 float), width (1 float), height (1 float), tint (1 float), phase (1 float), totaling `INSTANCE_FLOATS` (8 floats) per instance.

### Calculating Instance Bounds
1. Call `Instancing.bounds(out, data, count, mesh)` to determine the bounding sphere encompassing `count` instances.
2. The function iterates through the instance data in `data`, tracking min/max coordinates and maximum scale factor.
3. The final sphere center and radius are calculated using the min/max bounds and the base mesh's reach and scale.

### Binding Instance Attributes
1. Call `Instancing.bind(gl, program, buffer, layout)` to set up the GPU state for instanced drawing.
2. The function binds the instance data `buffer` to `gl.ARRAY_BUFFER`.
3. For each attribute defined in `layout.attributes`, it queries the location using `ProgramState.of(gl, program).attribute(name)`.
4. It enables the attribute array, sets the pointer (stride is `layout.floats * 4`, offset is `n * 16`), and crucially sets the divisor to 1 (`gl.vertexAttribDivisor(loc, 1)`).

### Unbinding Instance Attributes
1. Call `Instancing.unbind(gl, locations)` to revert the GPU state after instanced rendering.
2. For each location provided, it sets the divisor back to 0 (`gl.vertexAttribDivisor(loc, 0)`) and disables the vertex attribute array.

## Changing it
### Modifying the Compact Instance Data Structure
1. Update the `INSTANCE_FLOATS` constant if the data layout changes.
2. Update the `INSTANCE_ATTRIBUTES` constant if the attribute names in the shaders change.
3. Modify the `Instancing.pack` function to write the new data fields into the `out` array at the correct offsets.
4. Ensure the corresponding shader programs are updated to read the new fields.

### Implementing Full Instancing Support
1. Define a new `InstanceLayout` structure if the 16-float layout needs modification.
2. Update the `FULL_INSTANCES` constant definition.
3. Update `Instancing.bind` to accept and use the new layout structure when configuring the shader program.

## Contracts & pitfalls
- `Instancing.pack` assumes the input `out` array has sufficient capacity for `i * INSTANCE_FLOATS` elements.
- `Instancing.bind` relies on `ProgramState.of(gl, program).attribute(name)` returning a valid location; if it returns `< 0`, the attribute is skipped.
- `Instancing.bind` sets `gl.vertexAttribDivisor(loc, 1)` which must be correctly reversed by `Instancing.unbind` setting it to 0.
- `Instancing.bounds` assumes the base mesh's `Sphere` object (`mesh`) is correctly defined and accessible.

## Configuration
No configuration.
