# Culling Logic (`src/core/render/culling.ts`)

This file provides mathematical utilities for determining if 3D objects, represented by bounding spheres, are visible within a camera's view frustum or how they scale when transformed.

## Look here to
- How to calculate the six planes defining the view-projection frustum from a `mat4`.
- What the `localBoundingSphere` function does for a given `MeshData`.
- How to check if a sphere is entirely inside the view frustum using `sphereInFrustum`.
- How to transform a local bounding sphere into world space using a transformation matrix.

## Not here
- Mesh data structure definition: `MeshData` is imported from [../mesh.md](/src/core/render/mesh.md).
- Matrix and vector math primitives: Functions like `vec3.create()` and `mat4` are imported from `gl-matrix`.

## How it works
### Calculating Frustum Planes
1. Call `frustumPlanes(m)` with the view-projection matrix `m`.
2. The function iterates six times (for left, right, bottom, top, near, far).
3. For each plane, it calculates coefficients (a, b, c, d) by combining rows of the matrix `m` and applies a sign based on the plane index.
4. The resulting coefficients are normalized by their length (`len`) and stored in the output `Float32Array`.

### Bounding Sphere Calculation
1. Call `localBoundingSphere(meshData)` with the mesh data.
2. It first checks the `localSpheres` WeakMap cache using the mesh's vertex array as the key.
3. If not cached, it finds the minimum and maximum coordinates (`min`, `max`) across all vertices.
4. The center is calculated as the midpoint between `min` and `max` using `vec3.lerp`.
5. The radius squared (`r2`) is determined by finding the maximum squared distance from the center to any vertex.
6. The sphere is created, cached, and returned.

### Sphere Transformation
1. Call `transformSphere(out, local, m)` to transform a sphere.
2. The sphere's center is transformed from local space to world space using `vec3.transformMat4(out.center, local.center, m)`.
3. The radius is scaled by multiplying the local radius by the `maxScale(m)` of the transformation matrix.

## Changing it
### Adjusting Frustum Plane Calculation
1. Modify the logic inside `frustumPlanes(m)` to change how the plane coefficients (a, b, c, d) are derived from the input matrix `m`.
2. Ensure the normalization step (`const len = Math.hypot(a, b, c) || 1;`) remains robust against zero-length vectors.

### Modifying Sphere Caching Behavior
1. Change the implementation of `localSpheres` (currently a `WeakMap`) if the caching mechanism needs to change (e.g., to a standard `Map` or if caching should be disabled).
2. Update the logic in `localBoundingSphere` to handle the cache miss scenario differently.

## Contracts & pitfalls
- The `frustumPlanes` function assumes the input matrix `m` is a valid view-projection matrix.
- `sphereInFrustum` relies on the 24-element `Float32Array` structure produced by `frustumPlanes`, where each plane occupies 4 consecutive slots.
- `localBoundingSphere` relies on the input `MeshData` having a `vertices` array; if `vertices` is null or empty, it returns `null`.
- The `localSpheres` WeakMap uses the vertex array reference as the key; modifying the vertex array after caching will not invalidate the sphere.

## Configuration
No configuration.
