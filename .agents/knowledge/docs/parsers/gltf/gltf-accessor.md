# GltfAccessorReader (`src/parsers/gltf/gltf-accessor.ts`)

This class is responsible for decoding glTF 2.0 accessors and their associated bufferViews into usable numeric arrays and gl-matrix vectors.

## Look here to
- How do I read a VEC3 accessor into a `vec3[]` array?
- Where is the logic for applying sparse overrides to an accessor?
- How should I read triangle indices from a SCALAR accessor?
- What is the difference between `readFloat32` and `readIndices`?
- How is the byte offset calculated when reading from a bufferView?

## Not here
- The structure definitions for `GltfAccessor` or `GltfDocument` are in [parsers/gltf/gltf-types.md](/parsers/gltf/gltf-types.md).
- The overall loading pipeline that instantiates `GltfAccessorReader` is likely in [index.md](/index.md).

## How it works
### Reading a Float32Accessor
1. Check if `accessor` exists in `doc.accessors`.
2. Calculate `total` elements based on `accessor.count` and `TYPE_COMPONENTS[accessor.type]`.
3. Initialize output `Float32Array` (`out`).
4. If `accessor.bufferView` is defined, call `fillFromBufferView` to populate `out` using bufferView data.
5. If `accessor.sparse` exists, call `applySparse` to override values in `out`.
6. Return `out`.

### Reading Indices (SCALAR)
1. Check if `accessor` exists and has a `bufferView`.
2. Retrieve `view` from `doc.bufferViews`.
3. Determine `compBytes` from `accessor.componentType`.
4. Calculate `stride`, `baseOffset`, and initialize `DataView` (`dv`).
5. Loop `accessor.count` times, calling `GltfAccessorReader.readComponent` for each element using calculated offsets and stride.
6. Return the resulting array of numbers.

### Reading Vector/Matrix Accessors (VEC2, VEC3, MAT4)
1. Call `readFloat32(accessorIndex)` to get the raw data.
2. Based on the accessor type (e.g., VEC3), calculate the expected count (`Math.floor(data.length / N)`).
3. Loop through the data, using `vec2.fromValues` or `vec3.fromValues` (or manual assignment for MAT4) to construct and return the array of vectors/matrices.

### Reading Joint Data (readJoints)
1. Call `readFloat32(accessorIndex)` to get the raw data.
2. Create a `Uint16Array` of the same length as the float data.
3. Copy values from the float array into the `Uint16Array`.

### Applying Sparse Overrides
1. Check if `accessor.sparse` exists and has entries.
2. Retrieve index and value bufferViews.
3. Calculate base offsets for index and value buffers.
4. Loop through `sparse.count`:
    a. Read the `targetIndex` from the index buffer using `GltfAccessorReader.readComponent`.
    b. If `targetIndex` is valid, calculate the destination offset (`dst`).
    c. Read the source values from the value buffer.
    d. Copy the source values into the output array `out` at the destination offset `dst`.

## Changing it
### Changing Component Type Handling
1. Modify the `COMPONENT_BYTES` map if a new component type needs a different byte size.
2. Update the `switch` statement inside `GltfAccessorReader.readComponent` to handle the new type's reading logic (e.g., `dv.getFloat64`).

### Modifying Data Normalization Behavior
1. Locate `GltfAccessorReader.readComponent` and adjust the logic within the `case` blocks (e.g., changing division factors like 255 or 65535).
2. If the change affects how sparse data is read, also review `applySparse` to ensure the `normalized` flag is correctly passed.

## Contracts & pitfalls
- `readFloat32` assumes that if `accessor.bufferView` is present, the data is correctly laid out according to `accessor.type` and `accessor.count`.
- `readIndices` relies on `view.byteStride` being correct; if it's zero or missing, it defaults to component size, which might be incorrect for complex layouts.
- `readComponent` uses `true` for little-endian byte order by default for multi-byte reads (`getFloat32`, `getUint16`, etc.).
- The `readJoints` method assumes that the data read via `readFloat32` (which is Float32) can be safely cast to `Uint16Array` without loss of precision, which is a potential data contract violation if the source data is not strictly integer-like.

## Configuration
No configuration.
