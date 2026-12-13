# Primitives Index (`primitives/index.ts`)

This file acts as a barrel export, aggregating all primitive shape definitions from submodules into a single entry point.

## Look here to
- access all available geometric primitive types from a single import path
- see which specific primitive shapes are exposed by the primitives module
- find the entry point for importing any shape primitive

## Not here
- the implementation details of any specific primitive shape (e.g., how `CubePrimitive` is constructed)
- runtime logic for rendering or manipulating the primitives themselves

## How it works
### Exporting Primitives
1. The file imports all exported members from `./cube-primitive`, `./quad-primitive`, `./skybox-primitive`, `./sphere-primitive`, `./triangle-primitive`, `./plane-primitive`, and `./lathe-primitive`.
2. It re-exports these members, making them available under the `primitives/index.ts` path.

## Changing it
### Adding a new primitive shape
1. Create the new primitive file (e.g., `new-shape-primitive.ts`).
2. Add `export * from './new-shape-primitive'` to `primitives/index.ts`.

## Contracts & pitfalls
- This file relies on all imported primitive modules exporting their intended symbols correctly.
- Changes to the internal structure of any primitive module will only affect consumers importing from this index file.

## Configuration
No configuration.
