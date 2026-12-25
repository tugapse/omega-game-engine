# InstancedMeshRendererBehaviour (`src/behaviours/renderer/instanced-mesh-renderer-behaviour.ts`)

This class handles rendering a single mesh geometry multiple times using GPU instancing, allowing for per-instance transformations, scaling, tinting, and specialized effects like wind or baked prop data.

## Look here to
- How do I configure the `tipShade` or `tipColor` for grass-like effects?
- Where do I set the per-instance data (`data`) and the count for rendering?
- How can I enable baked prop features by setting `prop` and `propNormalMap`?
- What is the correct way to set the world-space bounds for the instances?
- How do I control the number of instances drawn using `drawCount`?
- Where is the `alphaCutoff` value read from, and how is it applied?

## Not here
- The definition of `INSTANCE_FLOATS` or `Instancing` logic: found in [core/render/instancing.md](/core/render/instancing.md).
- The definition of the base `MeshRendererBehaviour`: found in [behaviours/renderer/mesh-renderer-behaviour.ts](/behaviours/renderer/mesh-renderer-behaviour.md).
- The structure of the inspector definition: found in [core/inspector/inspector-spec.md](/core/inspector/inspector-spec.md).

## How it works
### Instancing Data Setup
1. Call `setInstances(data, count, bounds)` to load the instance data (`data`) and determine the total count (`this.total`).
2. If `bounds` are provided, `this.hasBounds` is set based on the count; otherwise, `Culling.localSphere(this.mesh?.meshData)` is used to calculate bounds, and `Instancing.bounds(...)` determines `this.hasBounds`.
3. The internal `version` is incremented upon setting new data.

### Rendering Flow
1. When rendering, `instancesDrawn` is calculated as `Math.max(0, Math.min(this.drawCount ?? this.total, this.total))`.
2. The `instancing` getter calls `this.upload()` to ensure the GPU buffer is synchronized with the current `this.version`.
3. `this.upload()` checks if `this.uploaded !== this.version`; if so, it uploads the relevant slice of `this.data` to the `WebGLBuffer` and updates `this.uploaded`.
4. `issueDraw()` is called, which retrieves the buffer and count, and then calls `this._gl.drawElementsInstanced(...)` using `this.instancesDrawn`.
5. Shader uniforms (`u_wind`, `u_round`, `u_fade`, `u_tipShade`, etc.) are set based on the current state properties before drawing.

## Changing it
### Modifying Instance Data Handling
1. Update the logic within `setInstances` if the calculation of `this.total` needs to change based on input `data` or `count`.
2. If the required data format changes, update the definition of `INSTANCE_FLOATS` in [core/render/instancing.ts](/core/render/instancing.ts) and verify the calculation in `setInstances`.

### Changing Shader Uniforms for Effects
1. If a new effect parameter is added (e.g., a new wind component), add the corresponding property to the class.
2. Update `initializeShader()` to conditionally add the new define (e.g., `add('NEW_EFFECT')`).
3. Update `issueDraw()` to set the new uniform (e.g., `shader.setVec3('u_newEffect', this.newEffectValue)`).

## Contracts & pitfalls
- `setInstances` must be called before rendering to populate `this.data` and `this.total`.
- `alphaCutoff` must be set *before* initialization if it is to affect rendering, as it is read-only in the inspector.
- The `wind` array must contain four elements if set, corresponding to direction (x, z), strength (m at the top), and speed.
- `prop` and `propNormalMap` must be set before initialization if baked prop features are required.
- The `upload()` method relies on `this.version` to trigger GPU updates; ensure any state change that requires a buffer update increments `this.version`.

## Configuration
No configuration.
