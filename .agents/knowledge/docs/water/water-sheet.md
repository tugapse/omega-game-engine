# Water Sheet (`src/water/water-sheet.ts`)

This file provides the `sheetHeightAt` function, which calculates the world height of the water surface at a specific world coordinate, incorporating wave effects based on the sheet's transformation.

## Look here to
- How to calculate the world height of the water surface at a given (x, z) coordinate?
- What is the transformation logic used to map world coordinates onto the 1x1m water sheet?
- How does the `sheetHeightAt` function determine if a point is outside the sheet's bounds?

## Not here
- The definition or structure of the `WaterWaves` object ([./water-waves.md](/src/water/water-waves.md)).
- The full matrix transformation details, only the application is shown here.

## How it works
### Calculating Height at World Point
1. Input world coordinates (x, z) and the sheet's model matrix (`matrix`) and waves (`waves`) are received.
2. The function calculates the local coordinates (u, v) within the 1x1m sheet space by inverting the sheet's transformation using the matrix components.
3. If the determinant (`det`) of the relevant sub-matrix is zero, the function returns `undefined` (no valid transformation).
4. If the calculated local coordinates (u, v) fall outside the range [-0.5, 0.5] in either dimension, the function returns `undefined` (point is outside the sheet).
5. Otherwise, the function returns the sheet's base height (derived from `m[13]`) plus the height returned by `waves.heightAt(x, z, cell)`.

## Changing it
### Adjusting boundary check for sheet size
1. Modify the condition `Math.abs(u) > 0.5 || Math.abs(v) > 0.5` in `sheetHeightAt` to change the effective size of the water sheet.
2. Ensure that if the boundary check is changed, the corresponding mesh generation logic (not in this file) is updated to match the new bounds.

## Contracts & pitfalls
- The function assumes the input `matrix` is a valid `mat4` transformation matrix.
- The calculation relies on the `WaterWaves.heightAt` method correctly handling the input world coordinates (x, z) and cell distance.
- If the determinant (`det`) is zero, the function immediately returns `undefined`, indicating a singular or degenerate transformation.

## Configuration
No configuration.
