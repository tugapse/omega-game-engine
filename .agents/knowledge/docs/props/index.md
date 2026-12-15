# Props Index (`src/props/index.ts`)

This file acts as a barrel export, aggregating and exposing functionality from specific property handling modules within the props directory.

## Look here to
- Access the `prop-bin-reader` functionality from the props module.
- Import the `prop-set` functionality into another part of the application.
- Find the entry point for property-related utilities.

## Not here
- The implementation details of reading binary properties (see [props/prop-bin-reader.md](/src/props/prop-bin-reader.md)).
- The implementation details of setting properties (see [props/prop-set.md](/src/props/prop-set.md)).

## How it works
### Exporting modules
1. The file uses `export * from './prop-bin-reader'` to make all public symbols from `prop-bin-reader` available at the root of the props namespace.
2. The file uses `export * from './prop-set'` to make all public symbols from `prop-set` available at the root of the props namespace.

## Changing it
### Adding a new property module
1. Create the new module file (e.g., `new-prop-module.ts`).
2. Add `export * from './new-prop-module'` to `src/props/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
