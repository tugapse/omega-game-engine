# InstancedMeshRendererBehaviour (`src/behaviours/renderer/instanced-mesh-renderer-behaviour.ts`)

This file manages the rendering of a single mesh repeated multiple times (instances) in a single draw call, handling instance data, visual effects like wind and tinting, and specialized rendering modes like baked props or impostors.

## Look here to
- How do I configure the `tipShade` or `wind` effects for the instances?
- Where do I set the instance data (`Float32Array`) and the count for rendering?
- How can I enable or disable specialized rendering modes like `prop` or `impostor`?
- What determines the final number of instances drawn (`instancesDrawn`)?
- How is the world-space bounding sphere calculated for the instances?

## Not here
- The definition of the instance data structure (`INSTANCE_FLOATS`, `InstanceSource`, `Instancing`) is in [core/render/instancing.md](/core/render/instancing.md).
- The base rendering behavior implementation is in [./mesh-renderer-behaviour.md](/src/behaviours/renderer/mesh-renderer-behaviour.md).
- The inspector definition structure is defined in [core/inspector/inspector-spec.md](/core/inspector/inspector-spec.md).

## How it works
### Setting Instance Data
1. Call `setInstances(data, count, bounds)`: This stores the instance data (`this.data`), calculates the total count (`this.total`), and increments the version (`this.version`).
2. If `bounds` are provided, `this.hasBounds` is set based on `this.total > 0`.
3. If no bounds are provided, `Culling.localSphere(this.mesh?.meshData)` is used, and `Instancing.bounds` is called to determine `this.hasBounds`.

### Rendering the Instances
1. The `instancing` getter is called, which invokes `this.upload()`.
2. `this.upload()` checks if `this.uploaded !== this.version`; if true, it uploads the relevant slice of `this.data` to the GPU buffer (`this.buffer`) and updates `this.uploaded`.
3. `issueDraw()` is called: It retrieves the shader, the effective count (`this.instancesDrawn`), and the buffer.
4. It conditionally sets uniforms (`u_wind`, `u_round`, `u_fade`, `u_tipShade`, `u_tipColor`) based on the behaviour's properties.
5. Finally, `this._gl.drawElementsInstanced` is executed using `this.instancesDrawn` as the count.

### Calculating Effective Draw Count
1. The `instancesDrawn` getter calculates the effective count as `Math.max(0, Math.min(this.drawCount ?? this.total, this.total))`.

## Changing it
### Modifying Wind Sway Behavior
1. Update the `wind` property on the instance behaviour instance.
2. Ensure the shader is configured to accept wind data by checking `initializeShader()` logic.
3. If changing the wind vector, ensure the corresponding uniform setting in `issueDraw()` is correct.

### Changing Instance Data Upload Logic
1. Modify the `setInstances` method to change how `this.total` is calculated from the input `data` and `count`.
2. Update the logic within `upload()` if the required slice of `this.data` changes based on `this.version`.

## Contracts & pitfalls
- `alphaCutoff` must be set before initialization if it is to affect rendering, as it is read-only in the inspector.
- `prop`, `propNormalMap`, `impostor`, `fade`, and `roundLight` must be set *before* initialization for the corresponding shader defines to be correctly added in `initializeShader()`.
- The `setInstances` method relies on `Culling.localSphere` or provided bounds to correctly determine `this.hasBounds`.
- `this.drawCount` defaults to `this.total` if null, and the final drawn count is capped by `this.total`.

## Configuration
No configuration.
