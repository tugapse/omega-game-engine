# LightsUBO (`src/core/render/lights-ubo.ts`)

This file manages the creation, updating, and disposal of the GPU buffer (Uniform Buffer Object) that holds all scene light data for rendering.

## Look here to
- How to update the GPU buffer with the current scene lights?
- What are the maximum counts for directional, point, and spot lights supported?
- How is the `LightsBlock` layout defined for the shader?
- Where do I find the default ambient light color if none is provided?
- How should I pass in shadow slot indices when updating the lights?

## Not here
- The specific implementation details of `DirectionalLight` or `PointLight` entities ([entities/lights/directional-light.md](/entities/lights/directional-light.md), [entities/lights/point-light.md](/entities/lights/point-light.md)).
- The definition of `EntityType` ([enums/entity-type.enum.md](/enums/entity-type.enum.md)).
- The main entry point for rendering or scene management ([index.md](/index.md)).

## How it works
### Creating LightsUBO
1. An instance of `LightsUBO` is created, which initializes a `WebGLBuffer` using the provided `WebGL2RenderingContext`.
2. The buffer is allocated with the size determined by `LIGHTS_LAYOUT.slots * 4`.

### Updating LightsUBO Data
1. The `update` method is called with an array of `Light` objects, optional `shadowSlots`, and optional `sky` data.
2. `LightsUBO.pack` is called to serialize the light data into the internal `data` buffer based on `LIGHTS_LAYOUT`.
3. The `data` buffer is then uploaded to the GPU buffer using `gl.bufferSubData`.
4. Finally, the buffer is bound to the `LIGHTS_BINDING_POINT` for shader access.

### Packing Light Data (`LightsUBO.pack`)
1. The function first determines the ambient light: either from an `EntityType.LIGHT_AMBIENT` light, or from the provided `sky` data, falling back to `DEFAULT_AMBIENT`.
2. The counts for directional, point, and spot lights are calculated by filtering the input `lights` array and stored in `L.counts`.
3. Directional lights are iterated over, normalizing their direction and packing position/color/shadow slot into `L.dirDirection` and `L.dirColor`.
4. Point lights are iterated over, packing world position, range, color, and attenuation values into `L.pointPosition`, `L.pointColor`, and `L.pointAtten`.
5. Spot lights are iterated over, packing world position, normalized direction, color, cone angles (converted to cosine), and attenuation into their respective slots.

## Changing it
### Increasing the maximum number of directional lights
1. Increase the value of `MAX_DIRECTIONAL_LIGHTS` constant.
2. Update the `LIGHTS_LAYOUT` definition to reflect the change in `dirDirection` and `dirColor` slot sizes.
3. Verify that the shader (`functions/light.frag`) uses the new maximum count correctly.

### Changing the ambient light fallback behavior
1. Modify the `DEFAULT_AMBIENT` constant definition.
2. Adjust the logic within `LightsUBO.pack` to change the fallback when no ambient light or sky data is present.

## Contracts & pitfalls
- The `LIGHTS_LAYOUT` structure dictates the exact memory layout (`std140`) expected by the shader; changes here must match the shader definition.
- The `update` method relies on `shadowSlots` correctly mapping `Light` instances to their assigned indices, otherwise lights might incorrectly report shadow status (-1).
- The `pack` method assumes that `l.color.toVec4()` provides the necessary RGBA values for light color packing.
- Cone angles for spot lights are expected in degrees in the input entity but are converted to cosine values in radians before being stored.

## Configuration
No configuration.
