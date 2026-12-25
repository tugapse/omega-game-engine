# GlStateGuard (`src/props/impostor/gl-state-guard.ts`)

This class manages and restores the WebGL rendering state that might be altered during rendering operations, ensuring subsequent rendering contexts are unaffected.

## Look here to
- How do I ensure the WebGL state is clean after a rendering pass?
- Where is the mechanism to save and restore the current WebGL context state?
- What state variables (like viewport or framebuffer) are being tracked by `GlStateGuard`?

## Not here
- The specific WebGL context implementation details are managed by the passed `gl` object.
- The logic for *when* to instantiate or call `restore()` is external to this class.

## How it works
### Initialization and State Capture
1. The `GlStateGuard` constructor is called with a `WebGL2RenderingContext` (`gl`).
2. It captures the current state of the GL context: `framebuffer`, `program`, `viewport`, `clearColor`, `depthFunc`, `depthMask`, and the enabled/disabled status of `BLEND`, `CULL_FACE`, `SCISSOR_TEST`, and `DEPTH_TEST`.
3. It explicitly disables `BLEND`, `CULL_FACE`, `SCISSOR_TEST`, and `DEPTH_TEST` immediately upon construction.

### State Restoration
1. The `restore()` method is called to revert the state.
2. It restores the bound `framebuffer` and active `program`.
3. It conditionally restores the `viewport` and `clearColor` if they were captured.
4. It restores the `depthFunc` and `depthMask`.
5. It re-enables or disables the tracked capabilities (`BLEND`, `CULL_FACE`, etc.) based on their initial state.
6. It cleans up by binding `null` to the vertex array and unbinding textures.

## Changing it
### Modifying tracked GL states
1. Identify which GL state parameters need to be tracked (e.g., adding a new state like `lineWidth`).
2. Add the corresponding `getParameter` call to the `GlStateGuard` constructor to capture the new state.
3. Add the corresponding restoration logic (e.g., `gl.lineWidth(this.lineWidth)`) to the `restore()` method.

## Contracts & pitfalls
- The `restore()` method assumes that the context state captured during construction is the only state that needs to be reverted for clean operation.
- The constructor explicitly disables blending, culling, scissors, and depth testing; any downstream code relying on these being enabled immediately after construction must account for this.
- The class relies on the input `gl` object being a valid `WebGL2RenderingContext`.

## Configuration
No configuration.
