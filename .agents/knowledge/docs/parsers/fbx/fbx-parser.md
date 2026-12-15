# FBX Parser (`src/parsers/fbx/fbx-parser.ts`)

This file is responsible for reading raw FBX file buffers and converting the proprietary FBX node structure into the structured `ModelData` format used by the system.

## Look here to
- How to configure the target FPS when parsing an FBX file using `parseFbx`.
- Where to find the logic for building the node hierarchy from FBX connections.
- How to modify the unit scale applied to the resulting `ModelData` based on FBX settings.
- How to implement custom logic when skinning data is present during mesh creation.
- Where the animation resampling logic is defined for converting FBX curves to `AnimationClip`.

## Not here
- The definition of the core data structures like `ModelData` or `AnimationClip` ([core/model/model-data.md](/core/model/model-data.md), [animation/animation-clip.md](/animation/animation-clip.md)).
- The low-level FBX file reading mechanism itself, which is handled by `readFbx` ([./fbx-reader.ts](/parsers/fbx/fbx-reader.ts)).
- The specific implementation of geometric data indexing, which is abstracted by the `LayerReader` interface.

## How it works
### Parsing an FBX file
1. `parseFbx` calls `readFbx` to obtain raw FBX node data.
2. It instantiates `FbxConverter`, passing the root nodes and the target FPS.
3. `FbxConverter.convert()` is called, which executes the pipeline:
    a. `readSettings()`: Extracts `UnitScaleFactor` and `UpAxis` from `GlobalSettings`.
    b. Iterates through root nodes to populate `objects` (all `FbxObject` instances) and `connections`.
    c. `readNodes()`: Traverses `Model` objects and `OO` connections to build the node hierarchy, assigning indices via `nodeIndexById`.
    d. `readMeshes()`: Iterates through `Model` objects of type `Mesh`, finds associated `Geometry` and `Skin` deformers, and calls `buildMesh` to create `MeshData` or `SkinnedMeshData`.
    e. `readAnimations()`: Scans for `AnimationStack` nodes, calling `readStack` for each to generate `AnimationClip`s.
4. The final `ModelData` object is returned.

### Reading a single AnimationStack
1. `readStack` iterates through `AnimationLayer`s and `AnimationCurveNode`s.
2. It uses `connections` to find the target `Model` object and the specific property ('T', 'R', or 'S').
3. It extracts keyframe data (`times`, `values`) from `AnimationCurve` objects.
4. It determines the frame range based on the earliest and latest key times.
5. It generates `AnimationChannel`s by evaluating the curves at fixed time steps (`tick(f)`).
6. Rotation channels apply pre/post rotations and hemisphere checks before creating the `AnimationClip`.

### Building MeshData
1. `buildMesh` retrieves vertices, polygons, and layer data (Normals/UVs) from the `Geometry` node.
2. It processes skin cluster data to build influence arrays.
3. `addVertex` ensures uniqueness by keying on (Control Point, Normal Index, UV Index).
4. Polygons are triangulated using a fan method based on the polygon vertex indices.
5. If skinning is present, `joints` and `weights` are populated, and warnings are issued if weights sum to zero.

## Changing it
### Adjusting Animation Resampling Rate
1. Modify the default value in `parseFbx` for `options.fps ?? 30`.
2. If you need to change the calculation of `TICKS_PER_SECOND`, modify the constant at the top of the file.
3. Ensure that any consumer of `ModelData` is aware of the fixed frame rate used by `AnimationClip`.

### Changing how FBX names are sanitized
1. Modify the logic within `cleanName` to handle new namespace patterns or character encodings.
2. If changing this affects how `FbxObject` names are derived, ensure `readNodes` uses the updated `cleanName`.

### Altering Mesh Vertex Uniqueness Logic
1. Modify the `addVertex` function within `buildMesh`.
2. If you need to include a new geometric attribute (e.g., tangent), update the `key` generation logic (`const key = \`${cp}/${ni}/${ui}\`;`) and update the vertex/normal/UV population logic accordingly.
3. If the new attribute is required for skinning, update the influence calculation in `addVertex`.

## Contracts & pitfalls
- **Transform Ignored:** The code explicitly ignores rotation/scaling pivots and offsets, as noted in `localTransform`.
- **Animation Interpolation:** Animations are always resampled into `LINEAR` interpolation clips.
- **Skinning Fallback:** If a skinned vertex has no weights, it is bound to the first bone (`k === 0 ? 1 : 0` logic in `addVertex`).
- **FBX Name Parsing:** `cleanName` assumes specific patterns for null terminators (`\u0000`) or namespace separators (`::`).
- **Unit Scale Default:** The default `unitScale` in `ModelData` is set to `0.01` if `UnitScaleFactor` is not found or invalid.

## Configuration
No configuration.
