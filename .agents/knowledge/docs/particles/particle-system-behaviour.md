# ParticleSystemBehaviour (`src/particles/particle-system-behaviour.ts`)

This file defines the core logic for a particle system, managing particle emission, simulation, rendering, and lifecycle based on whether particles are images or 3D models.

## Look here to
- How to change the particle system to use 3D models instead of images.
- Where to modify the particle simulation parameters like `sizeOverLife` or `colorOverLife`.
- How to implement custom particle behavior by integrating sub-emitters.
- How to adjust particle sorting order (e.g., `ParticleSorting.NewestOnTop`).
- Where to hook into particle collision detection using `ParticleRay`.
- How to control the system's lifecycle via `play()`, `pause()`, or `stop()`.

## Not here
- The specific implementation details of particle movement or physics simulation are in `ParticleSimulation` (internal).
- The actual geometry for particles is defined in `SpriteMesh` ([sprites/sprite-mesh.md]) or `CubePrimitive` ([primitives/cube-primitive.md]).
- The rendering pipeline for individual particles is handled by `ParticleShader` (internal) and `MeshRendererBehaviour` ([behaviours/renderer/mesh-renderer-behaviour.md]).
- Particle variants and their specific properties are managed by `ParticleVariants` (internal).

## How it works
### Initialization and Setup
1. The `ParticleSystemBehaviour` is instantiated, calling `Object.assign(this, ParticleDefaults.settings())` to load default settings.
2. `ParticleSimulation` is initialized, configured with the `COLLIDERS` function derived from `PhysicsWorld.main?.raycast`.
3. `ParticleTrailLook` and `ParticleSubEmitters` are initialized, setting up the ribbon rendering and sub-emitter communication.
4. `dress()` is called to set up the initial `Mesh` and `Shader` based on the initial `_kind` (`ParticleKind.Image`).

### Simulation Update Loop
1. In `update(elapsed)`, if `!this._started` and `this.playOnStart` is true, `play()` is called.
2. If `this._playing` is true, `this._simulation.advance()` is called, advancing the simulation based on elapsed time scaled by `this.speed` and preview speed if active.
3. `this.sync()` is called to ensure sub-emitters are synchronized with the current state.
4. If the system is not finished, not asked for by others, and no particles are alive, `finish()` is called.

### Receiving Particles from Sub-Emitters
1. If another system asks this one for particles, `receive(count, options)` is called.
2. This sets `this._playing = true` and calls `this._simulation.emit(count, this.place(), options)`, which generates the particles.
3. `this._unsettled` is set to true, triggering a change notification.

### Rendering Preparation (Image Particles)
1. If `this._kind` is `ParticleKind.Image`, `prepareView()` is called during rendering.
2. `loadTexture()` ensures the `textureUri` is loaded into the particle shader material.
3. If `this.sorting` is not `ParticleSorting.Distance`, the buffer is sorted using `this._sorter.sortByAge()`.
4. If `this.sorting` is `ParticleSorting.Distance`, the eye position is transformed into local space, and the buffer is sorted using `this._sorter.sort()`.
5. `write()` is called to update the instance data, potentially incorporating particle variants.

### Rendering (General)
1. `draw()` checks `this._kind`: if `Image`, it calls `drawRibbons()`; otherwise, it calls `super.draw()`.
2. `drawRibbons()` handles trail rendering by setting the shader to `this._ribbons.shader()` and calling `super.draw()`.
3. `issueDraw()` handles the actual drawing calls, using `gl.drawElementsInstanced` for own particles or iterating through variant batches.

## Changing it
### Changing Particle Type (Image to Model)
1. Set `this.kind = ParticleKind.Model`.
2. This triggers `dress()`, which replaces the `SpriteMesh` with a `CubePrimitive` and swaps the shader from `ParticleShader` to `LitShader` (or similar based on material).
3. Ensure `this.lit` is set correctly, as this affects the shader setup in `dress()`.

### Modifying Particle Emission Logic
1. Modify the `ParticleEmitOptions` structure or the logic within `this._simulation.emit()` (internal to `ParticleSimulation`).
2. If changing the simulation step timing, adjust the constant `PARTICLE_STEP` or how `elapsed` is used in `update()`.

### Adding a New Particle Property to Serialization
1. Add the new property name to the `SETTINGS` array.
2. Add the corresponding getter/setter to `ParticleSystemBehaviour`.
3. Update `toJsonObject()` and `fromJson()` to handle the new field, ensuring correct deserialization logic for complex types like `start`.

## Contracts & pitfalls
- The `_kind` dictates the entire rendering path: `ParticleKind.Image` uses `ParticleShader` and relies on `prepareView()` for sorting/texture loading, while `ParticleKind.Model` uses `LitShader` and relies on `_variants` for batching.
- Changing `this.kind` requires calling `dress()` and `changed()` to correctly re-initialize the mesh and shader pipeline.
- Particle sorting (`this.sorting`) is only performed in `prepareView()` for images; if this is changed, the sorting logic in `prepareView()` must be updated.
- The `_ribbons` rendering path is only active when `this._ribboning` is true, which is set during `drawRibbons()`.
- The `_bounded` state and `unroll()` logic must be correct if `worldBounds()` is to accurately report the particle system's spatial extent.

## Configuration
No configuration.
