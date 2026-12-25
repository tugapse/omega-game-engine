# Atmosphere (`src/sky/atmosphere.ts`)

This file calculates and stores pre-rendered light data for the sky and atmosphere based on sun position and environmental parameters.

## Look here to
- How do I update the sky texture data when the sun moves slightly?
- Where is the logic for calculating the horizon color (`horizon`)?
- What parameters control the atmospheric scattering and density?
- How is the `Atmosphere` object initialized and updated with new options?

## Not here
- The mathematical function for calculating the height of a specific row in the sky texture is in `Atmosphere.heightOf`.
- The core smoothing function used for transitions is in `core/smooth.ts` ([core/smooth.md](/core/smooth.md)).
- The underlying air physics calculations are encapsulated in the `Air` class, which is imported from `./air`.

## How it works
### Updating the Atmosphere State
1. Call `Atmosphere.update(sunUp, options)`: This checks if the current state (`this.air`, `this.madeFor`, `this.sunUp`) matches the new input parameters (`options`).
2. If the state is different (or if `this.air` is null), a new `Air` instance is created using `new Air({ turbidity, density })`.
3. `this.madeFor` is updated to reflect the current configuration (`${key},${altitude},${ground.join()}`).
4. If the configuration changed, `this.paths` are recalculated by iterating over `AIR_HEIGHT` rows and calling `this.air!.path(this.altitude, Math.sin(Atmosphere.heightOf(row)))`.
5. `this.sunUp` is set to the input `sunUp`.
6. `this.fill(this.air, ground)` is called to render the textures.
7. `this.version` is incremented.

### Rendering the Textures (`fill` method)
1. The method calculates `strength` using `SUNLIGHT` and `Atmosphere.adapted(sunUp)`.
2. It iterates through `AIR_HEIGHT` rows (`y`).
3. For each row, it calculates the vertical angle (`up`) and the horizontal spread factor (`across`).
4. It calls `air.spread(path, sunUp, ground, spread)` to calculate light spread.
5. It iterates through `AIR_WIDTH` columns (`x`).
6. It calculates the facing direction (`facing`) based on `up`, `across`, and the column index.
7. It calls `air.look(path, sunUp, facing, seen)` to calculate scattered light.
8. The final texel values are written to `this.texels` using `seen.air` and `seen.haze`, scaled by `strength`.
9. The horizon color (`this.around`) is accumulated during the loop based on the calculated texels.

## Changing it
### Adjusting the Sun Movement Threshold
1. Modify the constant `SUN_STEP` to change how small a change in sun height is before a recalculation occurs.
2. This change affects when `Atmosphere.update` returns early.

### Changing the Cloud Light Calculation
1. Modify the constant `CLOUD_HEIGHT` to change the altitude used for cloud light calculation.
2. This requires no other file changes as it is a constant used internally by `cloudLight`.

## Contracts & pitfalls
- The `update` method relies on the composite key `${key},${altitude},${ground.join()}` being stable for caching; changing the structure of `AtmosphereOptions` requires updating this key generation.
- The `texels` array size is fixed by `AIR_WIDTH` (32) and `AIR_HEIGHT` (64); changing these requires updating the array initialization and loop bounds in `fill`.
- The `sunlight` method assumes `this.air` is available; if `this.air` is null, it returns a hardcoded default `{ color: [1, 1, 1], strength: 1 }`.
- The horizon accumulation logic in `fill` uses a specific hardcoded row index (`y === AIR_HEIGHT / 2 + 3`) which dictates where the horizon color is sampled.

## Configuration
No configuration.
