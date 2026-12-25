# Affine (`src/core/quads/affine.ts`)

This file defines the `AffineMatrix` type and the `Affine` class, which provides static methods for performing 2D geometric transformations like translation, rotation, scaling, and inversion on a plane.

## Look here to
- How do I combine two transformations (e.g., rotate then translate)?
- What is the matrix representation for rotating and scaling around a specific point?
- How can I find the smallest bounding box for a transformed shape defined by an `AffineMatrix`?
- When should I use `Affine.invert()` and what does a `null` return signify?
- How is the identity transformation represented?

## Not here
- The definition of the 2D canvas or CSS rendering context.
- The specific implementation details of how the matrix is used by the canvas/CSS writer.

## How it works
### Creating the Identity Matrix
1. Call `Affine.identity()` to retrieve the matrix `[1, 0, 0, 1, 0, 0]`, representing no transformation.

### Combining Transformations
1. To apply `outer` after `inner`, call `Affine.multiply(outer, inner)`. This composition is non-commutative.

### Applying a Transformation
1. To transform a point $(x, y)$ using matrix $M$, call `Affine.apply(M, x, y)` to get the resulting coordinates $[x', y']$.

### Generating a Transformation About a Point
1. Call `Affine.about(x, y, angle, scaleX, scaleY, pivotX, pivotY)` to generate a matrix that rotates and scales around the specified pivot point $(pivotX, pivotY)$ before translating to $(x, y)$.

### Inverting a Transformation
1. To find the inverse of matrix $M$, call `Affine.invert(M)`. If the determinant is near zero, it returns `null` because the transformation is not invertible (e.g., a complete collapse).

### Calculating Bounding Box
1. To find the axis-aligned bounding box of a shape of size `width` $\times$ `height` after transformation $M$, call `Affine.bounds(M, width, height)`. This involves applying $M$ to the four corners of the original shape.

## Changing it
### Modifying the Matrix Multiplication Order
1. If the desired order of operations is reversed (i.e., `inner` applied after `outer`), swap the arguments in `Affine.multiply(outer, inner)` to `Affine.multiply(inner, outer)`.

### Changing the Rotation Convention
1. To change the rotation direction or coordinate system interpretation, modify the calculation of `r` and the subsequent use of `cos` and `sin` within `Affine.about()`.

## Contracts & pitfalls
- `AffineMatrix` structure: Must always be an array of 6 numbers: `[a, b, c, d, e, f]`.
- `Affine.multiply`: The order matters; `outer` is applied *after* `inner`.
- `Affine.invert`: Returns `null` if the determinant $|m_0 m_3 - m_1 m_2|$ is less than $1e-12$, indicating a singular matrix.
- `Affine.bounds`: Assumes the input shape is a rectangle defined by `width` and `height` starting at $(0, 0)$ before transformation.

## Configuration
No configuration.
