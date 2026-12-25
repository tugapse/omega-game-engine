# WaterBehaviour (`src/water/water-behaviour.ts`)

This file defines the `WaterBehaviour` class, which controls the visual, physical, and rendering properties of a water surface mesh, including wave simulation, reflection, and underwater effects.

## Look here to
- How to adjust the wave characteristics like `waveHeight` or `waveLength` for a specific water body.
- Where to modify the visual appearance of shallow vs. deep water using `shallowColor` and `deepColor`.
- How to change what the water reflects (`reflectionSource`) or the intensity of that reflection (`reflection`).
- How to implement or modify the underwater visual effects like `caustics` or `underwaterSway`.
- Where to find the logic to update the mesh resolution based on the water's size (`fitMesh`).

## Not here
- The core logic for wave propagation is handled by `WaterWaves` (internal to this file).
- The rendering pipeline setup is inherited from `MeshRendererBehaviour` ([behaviours/renderer/mesh-renderer-behaviour.md]).
- The structure for saving and loading water settings is defined in `JsonSerializedData` ([interfaces/json-serialized-data.md]).
- Camera interaction logic is found in `Camera` ([entities/camera.md]).

## How it works
### Initialization and Setup
1. The `WaterBehaviour` is instantiated via `WaterBehaviour.instanciate(gl)` which calls the parent constructor, setting `renderLayer` to `RenderLayer.TRANSPARENT` and disabling shadow casting.
2. The mesh data is initialized using `WaterMesh.of(16)` and the shader is created using `WaterShader(gl, this)`.

### Drawing Cycle
1. In `draw()`, `fitMesh()` is called to ensure the mesh resolution matches the water's current size and wave requirements.
2. `this.waves.set(this, this._time)` updates the wave simulation state.
3. `super.draw()` executes the rendering using the configured shader and mesh.

### Height and Bounds Calculation
1. `worldBounds(out: Sphere)` calculates the sphere bounds, adding the absolute `waveHeight` to the local sphere radius.
2. `heightAt(x: number, z: number)` calculates the world height at a point by first calling `this.waves.set()` and then querying `sheetHeightAt` using the water's model matrix and cell size.
3. `isUnder(point: ArrayLike<number>)` checks if a world point is submerged by calling `heightAt` and comparing the point's Y coordinate to the resulting height.

## Changing it
### Adjusting Wave Simulation Parameters
1. Modify properties like `waveHeight`, `waveLength`, `waveDirection`, or `choppiness` directly on the `WaterBehaviour` instance.
2. If the wave simulation needs to be entirely replaced, modify the usage of `this.waves` within `draw()` and `heightAt()`.

### Changing Mesh Resolution Dynamically
1. Modify the logic inside `fitMesh()` to change the criteria used in `WaterMesh.of()`, potentially altering how `WaterWaves.shortest()` is called.
2. Ensure that if `this.mesh.meshData` is updated, `this.shader?.initBuffers(this._gl, mesh)` is called to update the shader buffers.

### Modifying Serialization Behavior
1. To include a new configurable property, add it to the `PLAIN` array and implement corresponding getter/setter logic in `toJsonObject()` and `fromJson()`.
2. To prevent a property from being saved, ensure it is added to `_serializationIgnoreKeys` in the constructor.

## Contracts & pitfalls
- The `heightAt` calculation relies on `this.parent.transform.updateMatrices()` being called prior to the call to ensure the latest world matrix is used for wave calculation.
- The `reflectionSource` logic in `reflectsSky` dictates whether the sky cubemap is used; if set to `'color'`, the reflection is ignored regardless of `reflection` value.
- The `fromJson` method has a specific fallback: if `reflectionColor` exists but `reflectionSource` is missing, it defaults `reflectionSource` to `'color'`.
- The `cell` calculation depends on `this.size` (which uses the parent's model matrix) and the divisions set on the `WaterMesh` data.

## Configuration
No configuration.
