# ColorBalance (`src/post-processing/color-balance.ts`)

This file provides static methods for manipulating color spaces, specifically for adjusting white balance and applying zone-based color scaling for post-processing effects.

## Look here to
- How to calculate the linear color transformation matrix based on temperature and tint.
- Where to find the `zone` scaling factor applied to a specific `Color` object and `level`.
- How to generate the color transformation matrix using `ColorBalance.matrix(temperature, tint)`.

## Not here
- The definition of a `Color` object: found in [core/color.md](/core/color.md).
- The specific implementation of matrix multiplication or inversion: handled by `gl-matrix`.

## How it works
### Calculating Color Transformation Matrix
1. Check if `temperature` and `tint` are both falsy; if so, return an identity matrix (`mat3.create()`).
2. Calculate intermediate variables `t`, `x`, `y`, `X`, and `Z` based on `temperature` and `tint`.
3. Calculate the cone-based color components: `cones`.
4. Create the transformation matrix `to` by transposing the `TO_CONES` array into a `mat3`.
5. Invert `to` to get `from`.
6. Create a scaling matrix `scale` based on the `WHITE` reference values divided by the cone values.
7. The final matrix is computed as `mat3.multiply(from, from, mat3.multiply(scale, scale, to))`.

### Applying Zone Scaling
1. Calculate the `mean` of the input `color`'s RGB components, ensuring it is at least $10^{-3}$.
2. Calculate the scaling factor $k$ using the formula $(1 + \text{level}) / \text{mean}$.
3. If the sum of RGB components is positive, return the color components multiplied by $k$.
4. Otherwise (if sum is $\le 0$), return $[1 + \text{level}, 1 + \text{level}, 1 + \text{level}]$.

## Changing it
### Adjusting White Balance Parameters
1. Modify the logic within `ColorBalance.matrix` to change how `t`, `x`, or `y` are derived from `temperature` or `tint`.
2. If the relationship between temperature/tint and the resulting matrix is incorrect, update the constants used in the calculation.
3. Ensure the `TO_CONES` array accurately reflects the desired cone response if changing the underlying color model.

### Modifying Zone Scaling Behavior
1. Change the calculation of the `mean` inside `ColorBalance.zone` if the minimum threshold ($10^{-3}$) needs adjustment.
2. Alter the scaling factor $k$ calculation if the relationship between `level` and the resulting color intensity needs modification.
3. Update the fallback logic in `ColorBalance.zone` if the behavior for dark colors needs to change.

## Contracts & pitfalls
- The `ColorBalance.matrix` function relies on `gl-matrix` correctly handling matrix inversion and multiplication.
- The `ColorBalance.zone` function assumes that the input `Color` object from [core/color.md](/core/color.md) has accessible `r`, `g`, and `b` properties.
- The matrix calculation uses `mat3.transpose` and `mat3.invert` which must succeed; the code handles the null case for `mat3.invert` by using `!`.

## Configuration
No configuration.
