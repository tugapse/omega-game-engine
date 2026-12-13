# Entity Index (`src/entities/index.ts`)

This file serves as a barrel export, aggregating and re-exporting core entity definitions from submodules within the entities directory.

## Look here to
- Access the main entry point for all entity types in the repository.
- Find the definitive list of exported entity types like `Lights`, `Camera`, or `Scene`.
- Understand which specific entity modules are bundled together for external use.

## Not here
- The specific implementation details of `Lights`, `Camera`, or `Scene` entities (see their respective modules).
- Logic for how these entities interact or are used in a larger system.

## How it works
### Aggregating entity definitions
1. The file uses `export * from './lights'` to make all exports from `src/entities/lights.ts` available at this path.
2. It repeats this pattern for `./camera`, `./entity`, and `./scene`, consolidating them under the current export scope.

## Changing it
### Adding a new entity type
1. Create the new entity definition file (e.g., `src/entities/new_type.ts`).
2. Add `export * from './new_type'` to `src/entities/index.ts`.
3. Update any consuming modules that rely on the new entity type.

## Contracts & pitfalls
- This file acts purely as a namespace aggregator; it introduces no runtime logic or state.
- Changes here only affect the public API surface of the `entities` module.

## Configuration
No configuration.
