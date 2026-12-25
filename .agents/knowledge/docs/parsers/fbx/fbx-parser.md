# FbxParser (`src/parsers/fbx/fbx-parser.ts`)

This file is responsible for reading binary or ASCII FBX file buffers and converting the raw FBX structure into a structured `ModelData` object containing nodes, meshes, materials, and animations.

## Look here to
- How to convert an FBX buffer into a complete `ModelData` structure.
- Where to find the logic for resampling animations to a specific FPS.
- How to handle the conversion of Euler angles to quaternions using specific rotation orders.
- Where the logic resides for building mesh geometry, including triangulation and skinning.
- How to read material properties and associate textures within the FBX structure.

## Not here
- The definition of the core data structures like `ModelData` or `ModelMaterial` ([core/model/model-data.md](/core/model/model-data.md)).
- The specific implementation of the FBX reader utility ([./fbx-reader.ts](/src/parsers/fbx/fbx-reader.ts)).
- The definition of animation clips ([animation/animation-clip.md](/animation/animation-clip.md)).

## How it works
### Parsing an FBX file
1. `FbxParser.parse` calls `FbxReader.read(buffer)` to get raw FBX nodes.
2. It instantiates `FbxConverter` with the root nodes and target FPS.
3. `FbxConverter.convert()` is called, which executes the pipeline:
    a. `readSettings()`: Reads global settings like `UnitScaleFactor` from 'GlobalSettings'.
    b. Iterates through 'Objects' children to populate `this.objects` map.
    c. Iterates through 'Connections' children to populate `this.connections` array.
    d. `readNodes()`: Traverses objects to build the node hierarchy, setting parent/child relationships and assigning indices.
    e. `readMeshes()`: Iterates through 'Model' objects to build `MeshData` or `SkinnedMeshData`, which involves finding associated 'Geometry', 'Deformer' (Skin), and 'Material' objects.
    f. `readAnimations()`: Scans for 'AnimationStack' nodes and calls `readStack()` for each.
4. The resulting `this.model` is returned.

### Reading a single AnimationStack
1. `readStack` iterates through 'AnimationLayer' children to find 'AnimationCurveNode's.
2. For each curve node, it finds the target model via 'OP' connections.
3. It extracts time/value data from 'AnimationCurve' objects using `FbxReader.value`.
4. It determines the start/end time across all curves.
5. It calculates the required number of frames based on the time span and target FPS.
6. It iterates through frames, calling `FbxConverter.evaluate` to sample the curve values at the calculated tick time.
7. For rotation, it applies pre/post rotations and converts Euler angles to quaternions using `FbxParser.eulerToQuat`.
8. A new `AnimationClip` is constructed and returned.

## Changing it
### Adjusting the default animation frame rate
1. Modify the default value passed to `FbxConverter` inside `FbxParser.parse` (currently 30).
2. Update the logic within `readStack` if the calculation of `frames` needs to change based on a new default.

### Changing how mesh vertices are generated
1. Modify the `addVertex` function inside `FbxConverter.buildMesh`.
2. Adjust the logic for determining the key (`cp/${ni}/${ui}`) if different geometric attributes must be used for uniqueness.
3. If skinning logic needs modification, update the influence calculation within `addVertex`.

## Contracts & pitfalls
- **Transform Handling:** The parser explicitly ignores rotation/scaling pivots and offsets; relying on these will result in incorrect transforms.
- **Animation Interpolation:** Animations are always resampled to `LINEAR` interpolation during conversion.
- **FBX Structure Reliance:** The conversion heavily relies on specific node names ('Objects', 'Connections', 'GlobalSettings') and property keys ('UnitScaleFactor', 'Lcl Translation', etc.).
- **Skinning Weights:** If a skinned vertex has no influences, it is bound to the first bone (index 0) with a weight of 1.
- **UV Coordinate System:** FBX UVs are read assuming the bottom row is the start of the image, but the code inverts the V coordinate (`1 - uvs.data[ui * 2 + 1]`).

## Configuration
No configuration.
