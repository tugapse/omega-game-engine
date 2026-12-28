# ProgramState (`src/core/render/program-state.ts`)

This file manages the state of a linked WebGL program, tracking uniform locations, last known values, and which user is currently "claiming" the program state for rendering.

## Look here to
- How do I check if a specific uniform value has changed before sending it to the GPU?
- Where is the mechanism to ensure uniforms not set by the current user are reset to zero?
- How do I retrieve the WebGLUniformLocation for a specific uniform name on a program?
- What is the difference between `changes()` and `send()` when updating uniform values?

## Not here
- The actual WebGL context or program linking logic is external to this state management class.
- The definition of `UniformKind` is used here but its specific implementation details are not detailed.

## How it works
### ProgramState Initialization and Retrieval
1. Access `ProgramState.of(gl, program)` to retrieve or create the singleton state object associated with a specific `WebGLProgram` using a `WeakMap` (`states`).
2. `ProgramState` is instantiated with the `WebGL2RenderingContext` (`gl`) and the `WebGLProgram`.

### Uniform Location Retrieval
1. Call `uniform(name)`: Checks `this.uniforms`. If the location is missing, it calls `this.gl.getUniformLocation(this.program, name)` and stores it before returning it.
2. Call `attribute(name)`: Checks `this.attributes`. If the location is missing, it calls `this.gl.getAttribLocation(this.program, name)` and stores it before returning it.

### Uniform Value Tracking (`changes`)
1. Call `changes(name, value)`: Checks `this.values` for the last known value.
2. If `value` is a number, it compares it directly to the last value. If different, it updates `this.values` and returns `true`.
3. If `value` is an `ArrayLike<number>` (e.g., a vector/matrix), it checks if the stored `Float32Array` matches the new value element-wise. If different, it updates the array (using `last.set(value)`) and returns `true`.
4. Otherwise, it stores a new `Float32Array` copy of the input value and returns `true`.

### Sending Uniforms (`send`)
1. Call `send(name, kind, value, use)`: First, it checks if the uniform location exists via `this.uniform(name)`.
2. It then calls `this.changes(name, value)`. If `changes` returns `false`, the function exits immediately.
3. If changes are detected, it records the `kind` in `this.kinds`.
4. It executes the provided `use()` callback.
5. Finally, it calls the private `upload` method to perform the actual GL call.

### Uploading Uniforms (`upload`)
1. The private `upload` method uses a `switch` statement based on `UniformKind`.
2. It dispatches to the appropriate WebGL function (`gl.uniform1f`, `gl.uniform2fv`, etc.) using the retrieved location and value.

### Claiming State (`claim`)
1. Call `claim(user, own, use)`: This is called when a new user takes control of rendering.
2. If the current `this.user` is the same as the input `user`, it returns immediately.
3. It sets `this.user` to the provided `user`.
4. It iterates over uniforms in `own` that are missing from `this.kinds`.
5. For each missing uniform, it retrieves the last known value from `this.values` and calls `this.send` to upload that value, using `0` if the value was a scalar.

## Changing it
### Modifying Uniform Value Comparison Logic
1. Locate `ProgramState.changes`.
2. Adjust the comparison logic within the `if (typeof value === 'number')` block or the `if (last instanceof Float32Array ...)` block to change how equality is determined.
3. No other files appear to need modification based on this component's internal logic.

### Changing the Default Value for Unclaimed Uniforms
1. Locate `ProgramState.claim`.
2. Modify the line `this.send(name, this.kinds.get(name)!, typeof last === 'number' ? 0 : new Float32Array(last.length), use);` to change the default value sent when a user claims the program and a uniform hasn't been set by them.

## Contracts & pitfalls
- Uniform values *must* be set through `changes()` before they are sent via `send()`, otherwise the value will be stale or incorrect.
- The `claim()` method relies on `this.kinds` being accurate; if a uniform is set but not recorded in `this.kinds`, `claim()` will incorrectly reset it to zero.
- The `WeakMap` (`states`) relies on the `WebGLProgram` object being garbage collected when the program is no longer in use to prevent memory leaks.
- The `changes` method for arrays relies on `Math.fround()` for comparison; this is a specific implementation detail for float precision that must be respected.

## Configuration
No configuration.
