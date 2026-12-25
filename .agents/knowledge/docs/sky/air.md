# Air (`src/sky/air.ts`)

This file defines the physical parameters and mathematical models for simulating light scattering and atmospheric effects based on height and viewing angle.

## Look here to
- How to adjust the atmospheric scattering profile for different planetary conditions?
- Where is the calculation for light attenuation stored for various heights and angles?
- How should I modify the simulation flow when calculating light scattered more than once (`prepare`)?
- What are the constants defining the planet's radius and atmosphere boundaries?

## Not here
- The overall atmospheric simulation pipeline is managed in [sky/atmosphere.md](/sky/atmosphere.md).
- The specific light scattering functions are defined in the `Air` class methods.

## How it works
### Initialization
1. The `Air` constructor is called with `AirOptions`, which triggers `fillTable()`.
2. `fillTable()` iterates through heights (`HEIGHTS`) and angles (`ANGLES`) to pre-calculate light transmission values and stores them in `this.table`.

### Calculating Light Through the Atmosphere (`through`)
1. `through(r, up, out)` calculates light transmission for a path that does not hit the ground.
2. It determines the appropriate indices (`x0`, `y0`) in the pre-calculated `this.table` based on the path geometry (`r`, `up`).
3. It performs bilinear interpolation across the four surrounding points in `this.table` to determine the final transmitted light (`out`).

### Calculating Light Scattered Once (`look`)
1. `look(path, sunUp, facing, out)` calculates the direct light scattered towards the eye from the sun.
2. It iterates through `VIEW_STEPS` of the `path`, using the pre-calculated `this.table` to find the light contribution for each step.
3. It accumulates the contributions for red, green, and blue channels into `out.air` and `out.haze`.

### Calculating Light Scattered More Than Once (`prepare` and `spread`)
1. `prepare(sunUp, ground)` calculates the light scattered multiple times (`this.again`) for various levels.
2. It iterates through atmospheric levels (`LEVELS`) and gathers light contributions across multiple directions (`GATHERED`).
3. For each gathered direction, it simulates light propagation using `this.sunlight()` and calculates how much light is scattered (`once`) and retained (`kept`).
4. `spread(path, sunUp, ground, out)` uses the pre-calculated `this.again` values from `prepare` to combine the single-scattered light (`path.air`, `path.haze`) with the multiple-scattered light, and adds ground reflection if `path.hit` is true.

## Changing it
### Adjusting Atmospheric Density/Turbidity
1. Modify the `turbidity` or `density` values passed into the `AirOptions` when instantiating `Air`.
2. If the physical constants need changing, update the global constants like `AIR`, `HAZE`, or `OZONE`.
3. If the pre-calculation needs to be faster or more accurate, modify the loop bounds or logic within `fillTable()`.

### Changing the Shadow Edge Softness
1. Modify the global constant `SHADOW_EDGE`.
2. This change affects how `sunlight()` calculates the visibility factor (`seen`) and how `look()` uses it.

## Contracts & pitfalls
- The `Air` class relies heavily on the pre-calculated data in `this.table` from `fillTable()`; any change to the geometry or constants requires re-running this calculation.
- The `prepare` method must be called before `spread` is called, as `spread` relies on `this.again`.
- The `path` method returns an `AirPath` object whose structure (e.g., `steps`, `rows`) is rigidly defined and expected by `spread` and `look`.
- The `look` method uses `facing` (cosine of angle to sun) and `sunUp` (sine of sun's height) as inputs, which must be correctly derived from the viewing geometry.

## Configuration
No configuration.
