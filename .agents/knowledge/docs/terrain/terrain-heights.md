# TerrainHeights (`src/terrain/terrain-heights.ts`)

This class provides static methods for interpolating height values within a terrain cell and for encoding/decoding height data between `Float32Array` and `Uint16Array` formats.

## Look here to
- Implement height interpolation within a terrain cell using corner heights.
- Change the scaling factor or range used when encoding terrain heights to `Uint16`.
- Modify the decoding process when converting `Uint16` height data back to `Float32`.
- Understand the specific diagonal split logic used in `inCell` interpolation.

## Not here
- Terrain chunk structure or vertex definitions: These are external to this class.
- The overall terrain generation pipeline: This class handles data transformation, not generation flow.

## How it works
### Interpolating height in a cell
1. Call `TerrainHeights.inCell` with the four corner heights (`h00`, `h10`, `h01`, `h11`), fractional coordinates (`fx`, `fz`).
2. The function checks the condition `fz > fx`.
3. If true, it calculates the height using the formula: `h00 + fz * (h01 - h00) + fx * (h11 - h01)`.
4. If false, it calculates the height using the formula: `h00 + fx * (h10 - h00) + fz * (h11 - h10)`.

### Encoding heights to Uint16
1. Call `TerrainHeights.encode` providing the `Float32Array` of heights and the `[min, max]` range.
2. Calculate the scaling constant `k` as `65535 / (hi - lo)`.
3. Iterate through the input heights, applying the transformation: `Math.round(Math.min(Math.max((heights[i] - lo) * k, 0), 65535))`.
4. Store the result in the output `Uint16Array`.

### Decoding heights from Uint16
1. Call `TerrainHeights.decode` providing the `Uint16Array` data and the original `[min, max]` range.
2. Calculate the scaling constant `k` as `(hi - lo) / 65535`.
3. Iterate through the input data, applying the transformation: `lo + data[i] * k`.
4. Return the resulting `Float32Array`.

## Changing it
### Adjusting height encoding range
1. Modify the `range` parameter passed to `TerrainHeights.encode` to use a different `[min, max]` pair.
2. Ensure that the corresponding `range` is also used when calling `TerrainHeights.decode` to maintain consistency.

### Changing interpolation logic
1. Modify the conditional check in `TerrainHeights.inCell` (currently `fz > fx`) to change the branching logic.
2. Update the corresponding mathematical formulas within both branches of `TerrainHeights.inCell` if the interpolation scheme changes.

## Contracts & pitfalls
- The `encode` function assumes `hi > lo` to prevent division by zero when calculating `k`.
- The `inCell` interpolation relies on the specific diagonal split logic (`fz > fx`) being consistent across all consumers of this function.
- The `decode` function requires the exact same `[min, max]` range used during encoding to correctly reconstruct the original floating-point values.

## Configuration
No configuration.
