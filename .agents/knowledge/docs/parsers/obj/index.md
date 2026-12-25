# Object Parsers Index (`parsers/obj/index.ts`)

This file acts as an export barrel, aggregating all object model parsers from the `./obj-model-parser` module.

## Look here to
- Access the primary object model parser implementation.
- Find all available parsers related to object structures.

## Not here
No relevant external dependencies or complex logic are present in this file.

## How it works
### Exporting Object Parsers
1. The file executes a wildcard export (`export * from './obj-model-parser'`), making all publicly exported symbols from `./obj-model-parser` available under this index path.

## Changing it
### Adding a new object parser
1. Create the new parser file (e.g., `new-parser.ts`) within the `parsers/obj/` directory.
2. Export the new parser from that file.
3. Update this index file to include the new export: `export * from './new-parser';`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
