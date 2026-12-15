# InstancedMeshRendererBehaviour (`src/behaviours/renderer/instanced-mesh-renderer-behaviour.ts`)

This file implements a rendering behaviour that draws a single mesh multiple times using GPU instancing, allowing for per-instance variations like position, scale, tint, and wind effects.

## Look here to
- How to configure wind sway (`wind`) and foot darkening (`tipShade`) for instanced meshes.
- Where to set the instance data (`setInstances`) and control the number of instances drawn (`drawCount`).
- How to enable baked prop features like tinting, AO, and wind levels (`prop`, `alphaCutoff`).
- How to check if the calculated world bounds for all instances are correct (`worldBounds`).

## Not here
- The core logic for instancing data binding and buffer management is in [core/render/instancing.md](/core/render/instancing.md).
- The calculation of local bounding spheres and culling logic is in [core/render/culling.md](/core/render/culling.md).
- The base class functionality and general rendering pipeline structure are in [behaviours/renderer/mesh-renderer-behaviour.ts](/behaviours/renderer/mesh-renderer-behaviour.ts).

## How it works
### Setting Instance Data
1. Call `setInstances(data, count)` to load the `Float32Array` containing instance data.
2. The internal `total` instance count is determined based on the data length and `INSTANCE_FLOATS`.
3. `hasBounds` is set by calling `instanceBounds` using the mesh data and the provided instance data.

### Rendering the Instanced Mesh
1. The `issueDraw` method is called during the render pass.
2. It first checks if the shader, count, and buffer are available.
3. It conditionally sets uniforms (`u_wind`, `u_alphaCutoff`, `u_tipShade`, `u_tipColor`) based on the behaviour's properties.
4. `this.upload()` is called to ensure the instance data is synchronized to the GPU buffer.
5. `bindInstances` is used to get the necessary locations, followed by `this._gl.drawElementsInstanced` using the calculated `instancesDrawn` count.
6. `unbindInstances` cleans up the binding.

### Updating GPU Buffer
1. The private `upload()` method is called when `instancing` is accessed or during drawing.
2. It checks if `this.uploaded` differs from `this.version`.
3. If different, it binds the buffer, uploads the relevant slice of `this.data` using `gl.DYNAMIC_DRAW`, and updates `this.uploaded`.

## Changing it
### Modifying Instance Data Structure
1. Update the definition of `INSTANCE_FLOATS` in [core/render/instancing.ts](/core/render/instancing.ts) if the data structure changes.
2. Update the logic within `setInstances` to correctly parse the new data layout.
3. Update the shader uniforms set in `issueDraw` if new data fields are introduced.

### Changing Wind/TipShade Calculation
1. Modify the logic in `initializeShader` to conditionally add new shader defines based on new properties.
2. Update the uniform setting logic within `issueDraw` to pass new parameters to the shader.
3. Ensure the corresponding shader code in the material supports the new uniform inputs.

## Contracts & pitfalls
- The `setInstances` method relies on `INSTANCE_FLOATS` being correct for the provided `data` array.
- `instancesDrawn` defaults to `this.total` unless `drawCount` is explicitly set, which overrides the total count.
- The `alphaCut` getter relies on the material having a specific structure (`shader?.material as { mainTex?: { glTexture?: WebGLTexture | null } }`).
- The `worldBounds` method requires `this.hasBounds` to be true and `this.parent` to be present to execute `transformSphere`.

## Configuration
No configuration.
