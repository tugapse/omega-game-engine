# Parser Index (`parsers/index.ts`)

This file aggregates and exports the primary parser implementations for various file formats used by the omega-engine.

## Look here to
- find the entry point for all available parsers (MTL, OBJ, FBX, etc.)
- see which specific parser modules are exposed by the engine
- determine the structure of the parser interfaces available to consumers

## Not here
- the specific logic for parsing MTL files (see [parsers/mtl-parser.md](/parsers/mtl-parser.md))
- the implementation details of the OBJ parser ([parsers/obj-parser.md](/parsers/obj-parser.md))
- the definition of the parser interfaces themselves (see [parsers/interfaces.md](/parsers/interfaces.md))

## How it works
Definitions only: no runtime flow. This file acts as a barrel export, re-exporting all symbols from `./interfaces`, `./mtl-parser`, `./obj-parser`, `./fbx`, `./collada`, and `./xml`.

## Changing it
### Adding a new parser format
1. Create the new parser module (e.g., `new-format-parser.ts`).
2. Add `export * from './new-format-parser'` to `parsers/index.ts`.
3. Update any relevant configuration or registration points elsewhere in the engine if necessary.

## Contracts & pitfalls
- Consumers must import from this index file to access the full suite of parsers.
- The exported symbols are directly tied to the specific parser modules they originate from.

## Configuration
No configuration.
