# LightsUBO (`src/core/render/lights-ubo.ts`)

This file manages the packing of all scene lights (directional, point, spot) into a standardized GPU Uniform Buffer Object (UBO) for rendering.

## Look here to
- How to modify the maximum capacity for directional lights in the UBO.
- Where to find the structure definition (`LIGHTS_LAYOUT`) used for GPU data layout.
- How to update the GPU buffer with a new set of scene lights.
- What the `LIGHTS_BINDING_POINT` is used for in rendering setup.

## Not here
- The definition of individual light types: directional light details are in [entities/lights/directional-light.md](/entities/lights/directional-light.md).
- The core definition of a generic light entity: see [entities/lights/light.md](/entities/lights/light.md).
- The enumeration defining light types: check [enums/entity-type.enum.md](/enums/entity-type.enum.md).

## How it works
### Initializing LightsUBO
1. A `LightsUBO` instance is created, requiring a `WebGL2RenderingContext`.
2. The constructor creates a `WebGLBuffer` and initializes it with the size dictated by `LIGHTS_LAYOUT.slots * 4`.
3. The buffer is bound to `gl.UNIFORM_BUFFER` and then unbound.

### Packing Lights into Buffer
1. `packLights` is called, taking an array of `Light` entities and an optional `shadowSlots` map.
2. The ambient light is found using `lights.find` based on `EntityType.LIGHT_AMBIENT` and its color is set at `L.ambient`.
3. Lights are filtered into directional, point, and spot arrays, respecting `MAX_..._LIGHTS` limits.
4. The counts of each light type are written to `L.counts`.
5. For each directional light, its normalized direction and color (including shadow slot) are packed into `L.dirDirection` and `L.dirColor`.
6. For each point light, its world position, range, color, and attenuation factors are packed into `L.pointPosition`, `L.pointColor`, and `L.pointAtten`.
7. For each spot light, its world position, normalized direction, color, cone angles (converted from degrees to cosines), and attenuation are packed into `L.spotPosition`, `L.spotDirection`, `L.spotColor`, `L.spotCone`, and `L.spotAtten`.
8. The resulting `Float32Array` data is returned.

### Updating the GPU Buffer
1. The `update` method calls `packLights` to generate the data into `this.data`.
2. The buffer is bound to `gl.UNIFORM_BUFFER`.
3. `gl.bufferSubData` transfers the new data from `this.data` to the GPU buffer starting at offset 0.
4. The buffer is unbound, and then `gl.bindBufferBase` sets the buffer to be active at `LIGHTS_BINDING_POINT`.

## Changing it
### Increasing the maximum number of Point Lights
1. Increase the value of `MAX_POINT_LIGHTS` exported constant.
2. Update the calculation of `L.slots` within the `LIGHTS_LAYOUT` IIFE to reflect the new total size.
3. If the change affects memory layout, ensure the `Float32Array` initialization in `LightsUBO` constructor is updated if necessary (though the current implementation relies on `LIGHTS_LAYOUT.slots`).

### Changing the UBO Binding Point
1. Modify the `LIGHTS_BINDING_POINT` exported constant.
2. Update the `gl.bindBufferBase` call within the `LightsUBO.update` method to use the new point.

## Contracts & pitfalls
- The `LIGHTS_LAYOUT` structure must exactly match the `std140` layout expected by the shader (`functions/light.frag`).
- The `shadowSlots` map must correctly provide a unique index for every light that has a shadow, or the light will default to slot -1.
- The `packLights` function relies on `l.transform.worldPosition` being correctly calculated for all light entities.
- The `LightsUBO` must be disposed of via `dispose()` to prevent WebGL resource leaks.

## Configuration
No configuration.
