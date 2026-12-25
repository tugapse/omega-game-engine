# UnderwaterEffect (`src/water/underwater-effect.ts`)

This file implements the `UnderwaterEffect` as a `PostEffect` responsible for applying a full-screen visual effect when the camera is submerged in water.

## Look here to
- How to check if the camera is currently intersecting with any water volume.
- Where to find the shader uniform values needed for underwater rendering (e.g., `u_level`, `u_waves`).
- How to calculate the light properties (sky and sun) specifically for underwater rendering.
- How to modify the camera transformation matrices (`u_fromClip`, `u_toSheet`) used in the effect.

## Not here
- The definition of the water sources themselves: found in `water/underwater-source.ts` and `water/water-volume-behaviour.ts`.
- The structure of the scene objects: defined in `entities/scene.ts`.
- The specific rendering pipeline setup: managed by `core/render/render-pass.interface.md`.

## How it works
### Finding Water Presence
1. `UnderwaterEffect.find(scene, camera)` iterates through `scene.objects`.
2. For each object, it checks for `WaterBehaviour` or `WaterVolumeBehaviour`.
3. If a water behaviour is active and `water.underwater > 0`, it calls `UnderwaterEffect.reaches(water, eye, camera.nearPlane)`.
4. If `reaches` returns true, `this.water` is set, and the function returns true, indicating the effect should run.

### Setting Underwater Uniforms
1. `UnderwaterEffect.setUniforms` is called during the render pass.
2. It first binds the depth texture via `ctx.depth`.
3. It calculates `this.fromClip` by inverting `camera.projectionMatrix * view` (where `view` is camera view matrix with translation zeroed).
4. It calculates `this.toSheet` by inverting `w.sheetMatrix`.
5. It calls `UnderwaterEffect.light` to gather sky and sun light data.
6. It sets uniforms like `u_eye`, `u_time`, `u_level`, `u_cell`, and light data.

### Calculating Water Light
1. `UnderwaterEffect.light` initializes `WaterLight` using `AmbientHarmonics.at` if `skyLight` is provided, otherwise defaults to `[0.2, 0.2, 0.2]`.
2. It checks for an ambient light in `lights` and adds its color to `out.sky`.
3. It iterates through `lights` to find the strongest directional light.
4. For each directional light, it calculates `through` based on the light's direction relative to `FULL_SUN` and updates `out.sun` and `out.toSun` if the light is stronger than the current `strongest`.

## Changing it
### Adjusting Water Detection Threshold
1. Modify the `lens` calculation within `UnderwaterEffect.reaches` to change how close the camera must be to the water surface to trigger the effect.
2. If changing the threshold requires different wave height consideration, update the logic in `UnderwaterEffect.reaches`.

### Modifying Light Calculation
1. To change the default sky color when no sky light is present, modify the fallback value `[0.2, 0.2, 0.2]` inside `UnderwaterEffect.light`.
2. To change how the strongest directional light is determined, adjust the `strength` calculation within the loop in `UnderwaterEffect.light`.

## Contracts & pitfalls
- The `find` method relies on `entity.getBehaviour(WaterBehaviour)` or `entity.getBehaviour(WaterVolumeBehaviour)` returning a valid object if water is present.
- The `setUniforms` method assumes `this.water` is not null when called, as it uses the non-null assertion operator (`this.water!`).
- The `reaches` static method assumes `water.isUnder` correctly determines the horizontal position relative to the water surface.
- The `UnderwaterEffect.light` method assumes `lights` contains the necessary `LIGHT_AMBIENT` and `LIGHT_DIRECTIONAL` entities if those effects are expected.

## Configuration
No configuration.
