# Parsers/interfaces.ts (`parsers/interfaces.ts`)

This file defines the TypeScript interfaces used to structure and hold data parsed from standard 3D model files like OBJ and MTL.

## Look here to
- What structure should the final, consolidated mesh data look like after parsing an OBJ file?
- How should a single face (polygon) be represented with its associated vertex indices?
- What properties must be present in a material definition loaded from an MTL file?
- How are materials organized when parsing an entire MTL file?

## Not here
- The actual logic for reading or parsing OBJ or MTL files (this file only defines the data structures).
- The implementation details of the `vec4` type (it is imported from `gl-matrix`).

## How it works
Definitions only: no runtime flow. This file defines four interfaces: `ParsedObjData`, `ObjFace`, `MtlMaterial`, and `ParsedMtlData`, which serve as contracts for data structures used throughout the parsing pipeline.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- `ParsedObjData` expects all arrays (`vertices`, `normals`, `uvs`, `indices`) to be flattened arrays of numbers.
- `ObjFace` indices can contain `-1` for `uvs` or `normals` if those attributes are missing for a vertex in the source file.
- `MtlMaterial` properties like `Ns`, `Ka`, `Kd`, etc., are optional (`?`) and may be `undefined` if not present in the MTL file.
- `ParsedMtlData` requires material names to be unique keys.

## Configuration
No configuration.
