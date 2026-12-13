# LightsUBO (`src/core/render/lights-ubo.ts`)

This file manages the packing of all active light entities (directional, point, spot) into a single WebGL Uniform Buffer Object (UBO) for rendering.

## Look here to
- How to update the light data in the UBO for the current frame.
- Where the maximum counts for directional, point, and spot lights are defined.
- How to ensure the UBO is correctly bound to the shader pipeline.
- What the `std140` layout structure of the `LightsBlock` is.

## Not here
- The definition or logic for specific light types (e.g., `DirectionalLight` properties): see [entities/lights/directional-light.md](/entities/lights/directional-light.md).
- The definition of the base `Light` entity: see [entities/lights/light.md](/entities/lights/light.md).
- The mapping of light entities to shadow slots: this is passed into `packLights` as a `Map`.

## How it works
### Packing Light Data
1. `packLights` is called, taking an array of `Light` objects and an optional `shadowSlots` map.
2. Ambient light is extracted using `lights.find` based on `EntityType.LIGHT_AMBIENT` and placed at `L.ambient`.
3. Lights are filtered into directional, point, and spot arrays, respecting `MAX_DIRECTIONAL_LIGHTS`, `MAX_POINT_LIGHTS`, and `MAX_SPOT_LIGHTS`.
4. The counts for each light type are written to `L.counts`.
5. Directional lights are iterated: normalized direction and color/shadow slot are packed into `L.dirDirection` and `L.dirColor`.
6. Point lights are iterated: world position, range, color/shadow slot, and attenuation factors are packed into `L.pointPosition`, `L.pointColor`, and `L.pointAtten`.
7. Spot lights are iterated: world position, normalized light direction, color/shadow slot, cone angles (converted to cosine), and attenuation are packed into respective slots.
8. The resulting `Float32Array` data is returned.

### Updating the UBO
1. The `LightsUBO` constructor initializes a `WebGLBuffer` and allocates space based on `LIGHTS_LAYOUT.slots`.
2. The `update` method calls `packLights` to populate the internal `data` array.
3. The `update` method then calls `gl.bufferSubData` to upload the new `this.data` to the GPU buffer.
4. Finally, `gl.bindBufferBase` ensures the buffer is correctly bound at `LIGHTS_BINDING_POINT`.

## Changing it
### Increasing the maximum number of Point Lights
1. Modify `MAX_POINT_LIGHTS` constant.
2. Update the size calculation within `LIGHTS_LAYOUT` to reflect the new maximum slots.
3. Verify that `PointLight` entities are correctly handled in the filtering logic within `packLights`.

### Changing the UBO Binding Point
1. Modify the `LIGHTS_BINDING_POINT` constant.
2. Update the `LightsUBO.update` method to use the new binding point in `gl.bindBufferBase`.

## Contracts & pitfalls
- The `LightsUBO` assumes the shader uses the exact `std140` layout defined in `LIGHTS_LAYOUT`.
- Light colors are packed using `l.color.r * l.color.a`, meaning the alpha component of the light color is used as a multiplier for RGB intensity.
- Shadow slot indices must be consistent between the `shadowSlots` map and the packing logic; a missing slot defaults to -1.
- The cone angles for spot lights are expected in degrees when passed to `packLights` and are converted to cosine values internally.

## Configuration
No configuration.
