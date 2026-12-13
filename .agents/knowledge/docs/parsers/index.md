# Parsers Index (`src/parsers/index.ts`)

This file acts as a barrel export, aggregating and exposing all specific parser implementations within the `parsers` directory.

## Look here to
- access the main entry points for all available parsers (e.g., FBX, Collada, MTL).
- see which specific parser modules are available for use in the system.
- import a specific parser implementation without knowing its exact subdirectory structure.

## Not here
- The specific parsing logic for any format (e.g., FBX parsing logic is in [parsers/fbx.md](/src/parsers/fbx.md)).
- The definition of the parser interfaces themselves (see [parsers/interfaces.md](/src/parsers/interfaces.md)).

## How it works
### Exporting Parsers
1. The file uses `export * from './interfaces'` to expose type definitions.
2. It then uses `export * from './mtl-parser'` to expose the MTL parser implementation.
3. This pattern continues for `./obj-parser`, `./fbx`, `./collada`, and `./xml`, making all their contents available at the root of the `parsers` namespace.

## Changing it
### Adding a new parser format
1. Create the new parser implementation file (e.g., `new-format-parser.ts`) in the `parsers` directory.
2. Add `export * from './new-format-parser'` to `src/parsers/index.ts`.

## Contracts & pitfalls
- This file relies on all imported modules existing and exporting valid symbols; failure in any sub-module will affect the aggregate export.

## Configuration
No configuration.
