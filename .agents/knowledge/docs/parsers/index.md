# Parsers Index (`parsers/index.ts`)

This file acts as the central aggregation point, exporting all specific parser implementations (MTL, OBJ, FBX, etc.) from the `parsers` directory.

## Look here to
- find the entry point for any specific file format parser (e.g., MTL, GLTF).
- see which parser modules are currently exposed by the `parsers` package.
- determine the base interface definitions used across all parsers.

## Not here
- the specific logic for parsing MTL files (see `./mtl-parser`).
- the implementation details of the core engine loop ([engine.md](/engine.md)).
- the top-level application entry point ([index.md](/index.md)).

## How it works
Definitions only: no runtime flow. This file uses export re-export syntax (`export * from '...'`) to make the contents of `./interfaces`, `./mtl-parser`, `./obj-parser`, `./fbx`, `./collada`, `./gltf`, `./xml`, and `./obj` available directly under the `parsers` namespace.

## Changing it
### Adding a new parser type
1. Create the new parser module file (e.g., `new-format-parser.ts`).
2. Export the necessary components from that new file.
3. Add `export * from './new-format-parser'` to `parsers/index.ts`.

## Contracts & pitfalls
- The file relies on the existence and correct export structure of all referenced sub-modules (`./mtl-parser`, `./obj-parser`, etc.).
- Changes to the internal structure of any sub-parser module will require updating the export list here if the public API changes.

## Configuration
No configuration.
