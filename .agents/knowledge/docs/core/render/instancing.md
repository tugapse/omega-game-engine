# Instancing (`core/render/instancing.ts`)

This file manages the packing, bounding, and WebGL setup for rendering multiple copies (instances) of a single mesh efficiently.

## Look here to
- How do I write instance data (position, scale, tint, phase) into a buffer?
- What is the correct way to calculate the combined bounding sphere for a set of instances?
- How do I set up the WebGL program to read instance attributes correctly?
- Where is the constant defining the size of instance data in floats?

## Not here
- The definition of the `Sphere` object structure: see the `Sphere` import.
- The implementation details of `ProgramState`: see `./program-state.ts`.
- The logic for mesh culling: see `Sphere` import from `./culling.ts`.

## How it works
### Packing instance data
1. Call `Instancing.pack(out, i, x, y, z, turn, width, height, tint, phase)` to write instance data into the `out` buffer at offset `i * INSTANCE_FLOATS`.
2. Data is structured as: [x, y, z, turn, width, height, tint, phase].

### Calculating instance bounds
1. Call `Instancing.bounds(out, data, count, mesh)` with the instance data buffer, count, and base mesh sphere.
2. The function iterates through the first `count` instances, tracking min/max coordinates and maximum scale factor.
3. The resulting center and radius are calculated using the min/max bounds and the base mesh's reach.

### Binding instance attributes to WebGL
1. Call `Instancing.bind(gl, program, buffer)` to configure the shader program.
2. It maps `INSTANCE_ATTRIBUTES` to attribute locations using `ProgramState.of(gl, program).attribute(name)`.
3. For each attribute, it enables the array, sets the pointer (stride is `INSTANCE_FLOATS * 4`), and crucially sets the divisor to 1 (`gl.vertexAttribDivisor(loc, 1)`).

### Unbinding instance attributes
1. Call `Instancing.unbind(gl, locations)` to revert the state after rendering.
2. It iterates over the provided locations, setting the divisor back to 0 and disabling the vertex attribute array.

## Changing it
### Modifying instance data layout
1. Change the constants `INSTANCE_FLOATS` or `INSTANCE_ATTRIBUTES` in this file.
2. Update the `Instancing.pack` method to match the new layout.
3. Update the `Instancing.bounds` method to correctly read the new data offsets.
4. Update the `Instancing.bind` method to use the new stride calculation (`INSTANCE_FLOATS * 4`) and attribute mapping.

## Contracts & pitfalls
- `INSTANCE_FLOATS` must accurately reflect the number of floats written in `Instancing.pack`.
- `INSTANCE_ATTRIBUTES` must exactly match the names expected by the shaders compiled with INSTANCED (e.g., `default.vert`).
- When using `Instancing.bind`, the caller must ensure the buffer passed is correctly sized for `count * INSTANCE_FLOATS`.
- After rendering, `Instancing.unbind` *must* be called with the exact locations returned by `Instancing.bind` to restore per-vertex attribute behavior.

## Configuration
No configuration.
