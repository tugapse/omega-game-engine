# UnderwaterSource (`src/water/underwater-source.ts`)

This interface defines the required properties and methods for any object acting as a water source, providing data for rendering underwater effects.

## Look here to
- How do I access the water's surface position and scale?
- What properties control the color transition from shallow to deep water?
- Where is the logic to determine if a specific world point is submerged?
- How do I configure the visual effects like caustics or sun rays?

## Not here
- The implementation of the `WaterWaves` structure is detailed in [water/water-waves.md](/src/water/water-waves.md).
- The definition of `Color` is found in [core/color.md](/src/core/color.md).
- The engine's primary water behavior is defined in [engine.md](/src/engine.md).

## How it works
### Determining Submersion
1. Call `isUnder(point: ArrayLike<number>)` on an `UnderwaterSource` instance, passing a world point array.
2. The method returns a boolean indicating if the provided point is currently under the water surface.

## Changing it
### Modifying Water Visual Properties
1. Update the `shallowColor` or `deepColor` properties on the `UnderwaterSource` instance.
2. Adjust the `colorDepth` to change the depth at which the deep color takes effect.
3. Modify `underwater`, `underwaterSight`, or `underwaterSway` to tune the visual underwater appearance.

## Contracts & pitfalls
- The `sheetMatrix` must represent the water sheet's model matrix, specifically a 1x1m square scaled and moved by its entity.
- `isUnder` relies on the current state of the source's geometry and level definition.
- The `waves` property must conform to the `WaterWaves` structure.

## Configuration
No configuration.
