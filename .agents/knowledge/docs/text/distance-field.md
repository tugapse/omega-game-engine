# DistanceField (`src/text/distance-field.ts`)

This file implements the Distance Field algorithm to convert character coverage data into a texture of distances, suitable for rendering sharp outlines and soft shadows.

## Look here to
- How to generate the initial `outside` and `inside` distance arrays from character coverage data.
- Where the final distance value is calculated using the difference between the square roots of the outside and inside transforms.
- How the core distance transform (`transform` and `line`) is executed across rows and columns.

## Not here
- The definition of `FAR` constant.
- The specific mathematical formulas used for the initial `outside` and `inside` calculations (though they are implemented here).

## How it works
### Generating Initial Distances
1. Input `coverage`, `width`, `height`, and `spread` are used to initialize `outside` and `inside` Float64Arrays.
2. For each pixel, `outside[i]` is set based on `coverage[i]` relative to 1 (edge crossing), and `inside[i]` is set based on `coverage[i]` relative to 0 (inside).
3. `DistanceField.transform(outside, width, height)` is called to process the outside distances.
4. `DistanceField.transform(inside, width, height)` is called to process the inside distances.
5. A final `Uint8Array` is constructed where each element is calculated as `Math.max(0, Math.min(255, Math.round(255 * (0.5 - d / (2 * spread))))))` using `d = Math.sqrt(outside[i]) - Math.sqrt(inside[i])`.

### Performing the Distance Transform
1. `DistanceField.transform` determines the `longest` dimension (`Math.max(width, height)`).
2. It iterates through all rows (`for (let x = 0; x < width; x++)`) calling `DistanceField.line` to process horizontal lines.
3. It iterates through all columns (`for (let y = 0; y < height; y++)`) calling `DistanceField.line` to process vertical lines.
4. `DistanceField.line` populates the `f` array with the current row/column values from the `grid`.
5. It then uses a specialized algorithm (involving `v` and `z` arrays) to calculate the lower envelope of parabolas along that line, updating the original `grid` values.

## Changing it
### Adjusting the initial distance calculation
1. Modify the logic within the loop in `DistanceField.from` that calculates `outside[i]` and `inside[i]`.
2. Ensure the input `coverage` array structure (row by row) remains consistent with the expectation of the calling code.
3. Verify that the final scaling factor `(0.5 - d / (2 * spread))` produces the desired output range [0, 255].

### Changing the transformation method
1. Modify the `DistanceField.transform` method to change how the grid is processed (e.g., changing the order of row/column processing).
2. If changing the processing order, ensure that the `line` function's dependency on `offset` and `stride` remains valid for the new iteration pattern.

## Contracts & pitfalls
- The input `coverage` array must be structured row by row, corresponding to the `width` and `height` parameters.
- The `transform` method relies on `DistanceField.line` correctly updating the `grid` in place; any change to `line` must maintain the lower envelope logic.
- The final output scaling depends critically on the `spread` parameter; incorrect values will result in clipped or incorrect distance values.
- The `line` function uses `FAR` ($1e20$) as an initial boundary condition for the lower envelope calculation.

## Configuration
No configuration.
