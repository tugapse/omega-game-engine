# ActiveProbes (`src/reflections/active-probes.ts`)

This file manages and provides access to a sorted list of active `ReflectionProbe` instances, determining which probe should be used for rendering based on a given point in space.

## Look here to
- How do I update the set of available probes for rendering?
- Where is the logic to find the most appropriate probe for a specific world point?
- How do I pass reflection probe data (box, eye, blend) to a shader during drawing?
- What determines the order in which probes are considered?

## Not here
- The definition of a single `ReflectionProbe` or its properties ([./reflection-probe.md](/src/reflections/reflection-probe.md)).
- The structure of a `Shader` object ([shaders/shader.md](/src/shaders/shader.md)).
- The specific texture units used for reflection mapping ([./reflection-units.ts](/src/reflections/active-probes.ts)).

## How it works
### Initializing the probe list
1. Call `ActiveProbes.use(probes)` with an array of `ReflectionProbe` objects.
2. For each probe, calculate its bounding box (`toBox`) using `probe.worldToBox()`. If `toBox` is null, the probe is skipped.
3. Calculate the margin based on `probe.blend.value` and `probe.size()`.
4. Store the probe, `toBox`, margin, and volume in the internal list.
5. The list is sorted ascending by `volume` to ensure smaller, more specific probes are checked first.

### Finding a probe at a point
1. Call `ActiveProbes.at(point)` or internally use `ActiveProbes.find(point)`.
2. The internal `find` method iterates through `ActiveProbes.list` and uses `ReflectionProbe.inBox(point, toBox, margin)` to check for containment.
3. The first probe found (which is the smallest volume due to sorting) is returned.

### Binding probe data to a shader
1. Call `ActiveProbes.bind(gl, shader, point)`.
2. Check if the shader has the `u_probeOn` uniform.
3. If `point` is provided, find the corresponding `ActiveProbe` using `ActiveProbes.find(point)`.
4. Set `u_probeOn` to 1 if an active probe is found, otherwise 0.
5. If an active probe exists, set `u_probeBox`, `u_probeEye`, `u_probeBlend`, and `u_probeLevel` on the shader.
6. Bind the probe's cube map texture to the correct texture unit (`REFLECTION_UNITS.probe`).

## Changing it
### Changing the probe selection criteria
1. Modify the logic inside `ActiveProbes.find` to change how `ReflectionProbe.inBox` is evaluated, or change the sorting logic in `ActiveProbes.use`.
2. If changing the sorting criteria, ensure that the new ordering still respects the requirement that more particular (smaller) probes take precedence.

### Modifying probe data passed to shaders
1. Adjust the parameters passed to `shader.setMat4`, `shader.setVec3`, etc., within `ActiveProbes.bind`.
2. If changing the required uniforms, update the check `if (!shader.programState.uniform('u_probeOn')) return;` to check for the new uniform names.

## Contracts & pitfalls
- The list is always sorted by volume ascendingly; this order dictates precedence when boxes overlap.
- `ActiveProbes.at(point)` and `ActiveProbes.find(point)` rely on `ReflectionProbe.inBox` correctly implementing volume intersection logic.
- `ActiveProbes.bind` assumes `probe.cube` exists if `point` is not null, as it accesses `probe.cube!.texture`.
- The `margin` calculation relies on `probe.size()` returning non-zero values for division to be safe.

## Configuration
No configuration.
