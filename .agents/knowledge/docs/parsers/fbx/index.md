# FBX Parser Entry Point (`parsers/fbx/index.ts`)

This file serves as an export barrel, aggregating the `fbx-reader` and `fbx-parser` modules for the FBX format.

## Look here to
- Access the core FBX reading functionality.
- Use the FBX parsing logic.
- Find the entry points for FBX file processing.

## Not here
- Detailed implementation of FBX reading logic (see [fbx-reader](/parsers/fbx/fbx-reader.md)).
- Specific parsing algorithms for FBX structures (see [fbx-parser](/parsers/fbx/fbx-parser.md)).

## How it works
Definitions only: no runtime flow. This file exports all contents from `./fbx-reader` and `./fbx-parser`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
