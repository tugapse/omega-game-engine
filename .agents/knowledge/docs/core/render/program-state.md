# ProgramState (`src/core/render/program-state.ts`)

This file manages and caches the locations of uniforms and attributes for a linked WebGL program, tracking the last set values to avoid redundant state changes during rendering.

## Look here to
- How do I get the cached state object for a specific `WebGLProgram`?
- Where should I check to see if a uniform value has changed before sending it to the GPU?
- How do I retrieve the location ID for a specific attribute name on a program?
- What is the mechanism for ensuring only one `ProgramState` object exists per `WebGLProgram`?

## Not here
- The actual rendering loop or draw calls: this class only tracks state.
- The definition of `WebGLProgram` or `WebGL2RenderingContext`: these are assumed external types.

## How it works
### Retrieving ProgramState
1. Call `ProgramState.of(gl, program)` to retrieve or create the state object.
2. The static `states` WeakMap checks if a state exists for the `program`.
3. If absent, a new `ProgramState` instance is created using the provided `gl` and `program` and stored in `states`.
4. The existing or new state object is returned.

### Checking Uniform Changes
1. Call `programState.changes(name, value)` to check if the value needs updating.
2. The method retrieves the `last` stored value for `name` from `this.values`.
3. If `value` is a number, it compares directly to `last`. If different, it updates `this.values` and returns `true`.
4. If `value` is an `ArrayLike<number>` and `last` is a `Float32Array` of matching length, it performs an element-wise comparison. If all elements match, it returns `false`; otherwise, it updates `last` in place and returns `true`.
5. If the types do not match the array comparison, it converts `value` to a new `Float32Array` and stores it, returning `true`.

## Changing it
### Modifying Uniform Value Comparison Logic
1. Locate the `changes` method in `ProgramState`.
2. Adjust the logic within the `if (typeof value === 'number')` block to change the comparison criteria.
3. If changing array comparison, modify the loop condition and comparison within the `if (last instanceof Float32Array ...)` block.

## Contracts & pitfalls
- The `ProgramState` relies on the `WeakMap<WebGLProgram, ProgramState>` to manage state lifetime; ensure the `WebGLProgram` object remains valid while the state is needed.
- The `changes` method assumes that if a uniform is queried, it *must* be set through this method, or its remembered value will become stale.
- When comparing array values, the implementation relies on `Math.fround(value[i])` for comparison against the stored `Float32Array`.
- The constructor requires a valid `WebGL2RenderingContext` (`gl`) and a linked `WebGLProgram`.

## Configuration
No configuration.
