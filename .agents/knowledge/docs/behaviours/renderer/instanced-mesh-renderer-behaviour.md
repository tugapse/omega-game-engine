# InstancedMeshRendererBehaviour (`src/behaviours/renderer/instanced-mesh-renderer-behaviour.ts`)

This class manages the rendering of multiple copies (instances) of a single mesh in a single draw call, supporting per-instance transformations, scaling, and visual effects like wind and shading.

## Look here to
- How do I set the instance data for this renderer?
- Where do I configure the wind effect parameters for instancing?
- How do I limit the number of instances drawn using `drawCount`?
- How is the GPU buffer updated when instance data changes?
- Where is the bounding sphere calculated for instanced rendering?

## Not here
- The definition of the base mesh rendering logic: `MeshRendererBehaviour` ([behaviours/renderer/mesh-renderer-behaviour.md]).
- The core logic for binding and unbinding instance attributes: `core/render/instancing.ts` ([core/render/instancing.md]).
- The calculation of sphere bounds: `core/render/culling.ts` ([core/render/culling.md]).

## How it works
### Setting Instance Data
1. Call `setInstances(data: Float32Array, count)` to load the instance data.
2. This updates `this.data`, sets `this.total`, and increments `this.version`.
3. It checks if the mesh has bounds and calls `instanceBounds` from `core/render/instancing.ts` to set `this.hasBounds`.

### Rendering the Instanced Mesh
1. The `instancing` getter is called, which invokes `upload()` to ensure the GPU buffer is current based on `this.version`.
2. `issueDraw()` is called, which retrieves the buffer and instance count (`this.instancesDrawn`).
3. If `this.wind` is set, `shader.setVec4('u_wind', this.wind)` is executed.
4. If `this.tipShade > 0`, shading uniforms are set (`u_tipShade`, `u_tipColor`).
5. `bindInstances` is called to set up attributes, followed by `this._gl.drawElementsInstanced` using `this.instancesDrawn` as the count.
6. `unbindInstances` cleans up the attributes.

### Buffer Uploading
1. `upload()` checks if `this.uploaded` matches `this.version`.
2. If they differ, a buffer is created/bound, and `gl.bufferData` uploads the relevant slice of `this.data` to the GPU.
3. `this.uploaded` is updated to `this.version`.

## Changing it
### Modifying Wind Sway Behavior
1. Update the `wind` property on the instance: `this.wind = [x, z, strength, speed]`.
2. Ensure the shader is configured to handle wind by checking `initializeShader()` logic, which adds the 'WIND' define if `this.wind` is non-null.
3. No other files need modification unless the shader uniform name changes.

### Changing Shading Logic
1. Adjust `tipShade` or `tipColor` properties.
2. Verify that `initializeShader()` correctly adds the 'GRASS' define when `this.tipShade > 0`.
3. If the shader uniform names (`u_tipShade`, `u_tipColor`) change, update them in `issueDraw()`.

## Contracts & pitfalls
- The instance data (`data`) must contain `INSTANCE_FLOATS` (8) floats per instance.
- `setInstances` relies on `this.mesh?.meshData` being valid to calculate bounds via `localBoundingSphere`.
- The `drawCount` limits the drawn instances; if `null`, all instances (`this.total`) are drawn.
- The `upload()` method relies on `this.version` being incremented correctly in `setInstances` to trigger GPU updates.
- The `destroy()` method must be called to release the `WebGLBuffer` if it exists.

## Configuration
No configuration.
