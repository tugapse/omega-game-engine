# ParticleVariants (`src/particles/particle-variants.ts`)

This file manages the collection and state of different mesh variants used by particle systems, handling loading, synchronization, and rendering preparation for non-system meshes.

## Look here to
- How to update the set of particle variants being tracked in `ParticleVariants`?
- Where is the logic to determine which particles belong to the system's own mesh versus external variants?
- How to ensure all loaded particle mesh data is correctly uploaded to the GPU buffers?
- What are the properties (`reach`, `triangles`) calculated based on the loaded mesh variants?
- How does `ParticleVariants` synchronize its internal state with an external `ParticleVariant[]` list?

## Not here
- The definition of a single mesh data structure: see [core/mesh.md](/core/mesh.md).
- The parsing logic for model part URIs: see [core/model/model-part-uri.md](/core/model/model-part-uri.md).
- The mechanism for rendering batches: see [shaders/shader.ts](/shaders/shader.md).

## How it works
### Syncing Variants
1. Check if the incoming `list` matches the current internal state (`this._all`) based on length and matching `mesh` URIs.
2. If not the same, iterate over existing `this._all` and call `this.free(old)` for cleanup.
3. Rebuild `this._all` by mapping the incoming `list` using `this.start(mesh, weight)`.
4. Iterate over the incoming `list` and update the `weight` of each corresponding entry in `this._all` using `Math.max(v.weight, 0)`.

### Splitting Particles into Own/Other
1. Check if `this._own` array needs resizing based on `b.count`.
2. Filter `this._all` to separate ready meshes (`ready`) from others.
3. Calculate `whole` weight from ready meshes.
4. Reset `count` and resize `order` arrays for all variants in `this._all`.
5. Iterate through particle indices (`i` from 0 to `b.count - 1`):
    a. Calculate the target index `at` based on `b.pick[i]` and `whole`.
    b. Iterate through `ready` to find the `chosen` variant whose cumulative weight covers `at`.
    c. If a `chosen` variant is found, assign particle index `i` to `chosen.order` and increment `chosen.count`.
    d. If no `chosen` variant is found, assign particle index `i` to `this._own` and increment `this.ownCount`.
6. Return `this._own`.

### Uploading Instances
1. Iterate over every variant `v` in `this._all`.
2. If `v.count` is zero, skip.
3. Call the provided `write` function, passing `v.instances`, `v.order`, and `v.count`.
4. If `v.buffer` is null, create a new buffer using `this._gl.createBuffer()`.
5. Bind the buffer to `gl.ARRAY_BUFFER`.
6. Upload the instance data from `v.instances.data` to the buffer using `gl.bufferData` with `gl.DYNAMIC_DRAW`.

## Changing it
### Adjusting Particle Variant Loading Behavior
1. Modify the `start` method to change the initial state of a `Loaded` object before calling `this.load(v)`.
2. If changing the loading trigger, ensure the `_loaded` callback mechanism in the constructor is correctly invoked or bypassed.
3. If changing the error handling during loading, modify the `catch` block within `start` to alter the console logging or error propagation.

## Contracts & pitfalls
- The `sync` method assumes that if the list lengths and URIs match, the order of elements in the incoming `list` corresponds exactly to the order of elements in `this._all`.
- The `split` method relies on `b.pick` being a valid array of indices corresponding to the particle buffer capacity.
- The `upload` method assumes `v.instances.data` contains data structured for `FULL_INSTANCES.floats` floats per instance.
- The `load` method throws if the URI does not parse as a mesh type, which halts the loading process for that variant.

## Configuration
No configuration.
