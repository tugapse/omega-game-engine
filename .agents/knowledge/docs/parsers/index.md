# Parser Index (`parsers/index.ts`)

This file acts as the central aggregation point, exporting all available parser implementations (MTL, OBJ, FBX, etc.) from the `parsers` directory.

## Look here to
- How do I access the FBX parser implementation?
- Where are all the available parser interfaces defined?
- Which specific parser modules are currently available for export?

## Not here
- The detailed implementation logic for any specific parser (e.g., how `mtl-parser` processes data).
- The core engine execution flow ([engine.md](/engine.md)).

## How it works
Definitions only: no runtime flow. This file exports all contents from `./interfaces`, `./mtl-parser`, `./obj-parser`, `./fbx`, `./collada`, `./xml`, and `./obj`.

## Changing it
### Adding a new parser type
1. Create the new parser module file (e.g., `new-parser.ts`) in the `parsers` directory.
2. Add `export * from './new-parser'` to `parsers/index.ts`.
3. Ensure the new parser adheres to the interface defined in `./interfaces`.

## Contracts & pitfalls
- This file only exposes exports; it does not contain any parsing logic or runtime behavior.
- Changes to the exported names must be mirrored in any consuming code that relies on these exports.

## Configuration
No configuration.
