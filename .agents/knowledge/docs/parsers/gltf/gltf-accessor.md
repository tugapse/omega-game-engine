# GltfAccessorReader (`src/parsers/gltf/gltf-accessor.ts`)

This class is responsible for decoding glTF 2.0 accessors and their associated bufferViews into usable numeric arrays and gl-matrix vectors.

## Look here to
- how to read a glTF accessor as a flat Float32Array, including sparse data
- how to read triangle indices from a SCALAR accessor
- how to convert VEC2, VEC3, or MAT4 accessors into their respective gl-matrix types
- what the byte size mapping is for different glTF component types
- how to read color data, ensuring alpha defaults to 1 if not present
- how to handle sparse accessor data overrides

## Not here
- The definition of glTF types like `GltfAccessor` or `GltfDocument` ([./gltf-types.md](/src/parsers/gltf/gltf-types.md)).
- The core gl-matrix vector/matrix definitions (e.g., `vec2`, `mat4`).
- The overall pipeline flow that uses these readers (e.g., in [index.md](/index.md)).

## How it works
### Reading a Float32Array from an Accessor
1. `readFloat32(accessorIndex)` is called to get the raw data.
2. It checks if the accessor has a `bufferView`. If so, `fillFromBufferView` is called to populate the output array from the buffer view.
3. If the accessor has `sparse` data, `applySparse` is called to override values in the output array.
4. The resulting `Float32Array` is returned.

### Reading Indices (SCALAR)
1. `readIndices(accessorIndex)` is called.
2. It verifies the accessor and its required `bufferView`.
3. It calculates the stride based on `view.byteStride` or the component size.
4. It iterates through the count, calling `GltfAccessorReader.readComponent` for each element to extract the integer value.

### Reading Vectors (VEC2, VEC3)
1. `readVec2(accessorIndex)` or `readVec3(accessorIndex)` calls `readFloat32(accessorIndex)` to get the underlying float data.
2. It then iterates over the flat array, grouping elements by the component size (2 or 3) and constructing the corresponding `vec2` or `vec3` using `vec2.fromValues` or `vec3.fromValues`.

### Reading Colors
1. `readColors(accessorIndex)` determines the expected size (3 or 4) based on the accessor's type.
2. It calls `readFloat32(accessorIndex)` to get the data.
3. It iterates, constructing a `vec4`, defaulting the alpha component to 1 if the accessor type was VEC3.

### Reading Matrices (MAT4)
1. `readMat4(accessorIndex)` calls `readFloat32(accessorIndex)` to get the 16-component data.
2. It iterates, creating a new `mat4` for each element and copying the 16 values from the flat array into the matrix structure.

### Reading Joints (Uint16Array)
1. `readJoints(accessorIndex)` calls `readFloat32(accessorIndex)` to get the float data.
2. It then casts the resulting float array into a `Uint16Array`, effectively treating the floats as integers for storage.

## Changing it
### Modifying how sparse data is applied
1. Modify the logic inside `applySparse` to change how `targetIndex` is validated or how the source data is read from `valBuf`.
2. Ensure that any changes to `applySparse` are tested against the expected behavior of `readFloat32` when sparse data is present.

### Changing the default alpha for colors
1. Adjust the condition in `readColors` to change the default alpha value (currently 1) when the accessor type is 'VEC3'.
2. Verify that the resulting `vec4` structure is compatible with downstream consumers.

## Contracts & pitfalls
- `readFloat32` assumes that if `accessor.bufferView` is present, the buffer and view exist in `this.buffers` and `this.doc.bufferViews`.
- `readIndices` relies on `accessor.componentType` mapping correctly to `COMPONENT_BYTES`. If an unknown type is present, it returns `[]`.
- `readColors` assumes that if the type is VEC3, the data length is sufficient for 3 components per element; otherwise, it defaults alpha to 1.
- `readJoints` converts float data to `Uint16Array`; this implicitly assumes the float values are within the valid range for 16-bit unsigned integers.

## Configuration
No configuration.
