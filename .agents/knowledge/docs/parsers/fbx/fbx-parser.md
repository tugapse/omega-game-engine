# FBX Parser (`src/parsers/fbx/fbx-parser.ts`)

This file is responsible for reading binary or ASCII FBX files and converting the complex FBX structure into a standardized `ModelData` object containing nodes, meshes, materials, and animations.

## Look here to
- How to configure the animation frame rate when parsing an FBX file?
- Where is the logic to build a `SkinnedMeshData` from FBX geometry and deformers?
- How to adjust the `unitScale` applied to the final `ModelData`?
- What are the assumptions made regarding the FBX node hierarchy traversal?
- How is the quaternion rotation derived from Euler angles in FBX?

## Not here
- The definition of `FbxNode`, `FbxProp`, or the low-level FBX reading functions ([./fbx-reader.md](/parsers/fbx/fbx-reader.md)).
- The structure of the resulting `ModelData` or `ModelMaterial` ([core/model/model-data.md](/core/model/model-data.md)).
- The animation clip structure ([animation/animation-clip.md](/animation/animation-clip.md)).

## How it works
### Parsing the FBX File
1. `parseFbx` calls `readFbx` to get the raw FBX nodes from the buffer.
2. An instance of `FbxConverter` is created, initialized with the root nodes and the specified `fps`.
3. `FbxConverter.convert()` is called, which sequentially executes:
    a. `readSettings()`: Extracts `UnitScaleFactor` and checks `UpAxis` from `GlobalSettings`.
    b. Object identification: Iterates through 'Objects' children to populate `objects` map (ID, name, kind, type).
    c. Connection mapping: Iterates through 'Connections' children to build the `connections` array.
    d. `readNodes()`: Traverses the hierarchy based on 'OO' connections to build the node tree in `this.model.nodes`, mapping IDs to array indices.
    e. `readMeshes()`: Iterates over 'Model' objects, finds associated 'Geometry' and 'Deformer'/'Skin' objects, and builds `MeshData` or `SkinnedMeshData`.
    f. `readAnimations()`: Iterates over 'AnimationStack' objects, calling `readStack` for each to generate `AnimationClip`s.
4. The final `this.model` is returned.

### Reading a Single Animation Clip
1. `readAnimations` finds all 'AnimationStack' objects and calls `readStack`.
2. `readStack` iterates through 'AnimationLayer's and 'AnimationCurveNode's.
3. For each curve node, it finds the target 'Model' object via 'OP' connections to determine if the curve controls Translation ('T'), Rotation ('R'), or Scaling ('S').
4. Key times and values are extracted from 'AnimationCurve' nodes.
5. The time range is calculated, and the number of frames is determined based on `fps` and `TICKS_PER_SECOND`.
6. For each frame, `evaluate` is used to sample the curve values.
7. Rotation values are converted from Euler angles to Quaternions using `eulerToQuat` and adjusted for hemisphere consistency.
8. An `AnimationClip` is constructed and added to `this.model.clips`.

## Changing it
### Adjusting FBX Unit Scaling
1. Modify the logic within `FbxConverter.readSettings()` to change how `UnitScaleFactor` is interpreted or applied to `this.model.unitScale`.
2. Ensure the check for `typeof unit === 'number' && unit > 0` remains if conditional scaling is desired.

### Changing Mesh Vertex Generation Logic
1. Modify `buildMesh` to alter how vertices are created in `addVertex`. This involves changing the key generation (`key = \`${cp}/${ni}/${ui}\``) or how `mesh.vertices` are populated.
2. If changing vertex creation affects skinning, review the logic in `addVertex` to ensure `influences` array population remains consistent with the new vertex structure.

### Modifying Animation Interpolation
1. In `FbxConverter.readStack`, change the hardcoded interpolation string `'LINEAR'` when creating `AnimationChannel` objects.
2. If changing interpolation requires different sampling logic, modify the `evaluate` function or the loop structure within `readStack`.

## Contracts & pitfalls
- The FBX parser assumes that the hierarchy can be resolved by traversing 'OO' connections between 'Model' objects.
- The `readMeshes` logic relies on finding a corresponding 'Geometry' object for every 'Model' object that has mesh data.
- Rotation handling relies on `eulerToQuat` correctly interpreting the `RotationOrder` property from the FBX node.
- `readMaterial` assumes that texture connections are identified by properties starting with 'Diffuse', 'Normal', etc.
- The `globalMatrix` calculation recursively traverses the node tree; circular dependencies in the hierarchy will lead to stack overflow or incorrect results.
- FBX transformations involving pivots are explicitly ignored and logged as warnings in `localTransform`.

## Configuration
No configuration.
