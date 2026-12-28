# GLTF Parser Index (`parsers/gltf/index.ts`)

This file serves as the public entry point, re-exporting core components related to GLTF parsing from its submodules.

## Look here to
- access the GLTF type definitions
- use the main GLTF reader functionality
- utilize the GLTF accessor parsing logic
- invoke the primary GLTF parser implementation

## Not here
- specific implementation details of the GLTF reader ([parsers/gltf/gltf-reader.md]).
- the structure of GLTF data types ([parsers/gltf/gltf-types.md]).
- the logic for reading GLTF files ([parsers/gltf/gltf-reader.md]).

## How it works
Definitions only: no runtime flow. This file aggregates and exposes the functionality contained in its imported modules.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
