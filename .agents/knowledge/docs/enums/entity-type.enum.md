# EntityType (`enums/entity-type.enum.ts`)

This file defines a TypeScript enumeration, `EntityType`, which provides numerical identifiers for various types of entities within the engine for serialization and identification.

## Look here to
- What are the specific numerical identifiers for different entity types like `LIGHT_POINT` or `CAMERA`?
- How can I reference a known entity type across different parts of the engine?
- Where is the definitive list of supported entity types for serialization?

## Not here
- Engine initialization logic: handled in [engine.md](/engine.md).

## How it works
Definitions only: no runtime flow. This file defines the `EntityType` enum, mapping symbolic names (e.g., `STATIC`, `LIGHT_AMBIENT`) to fixed integer values (-1 through 5).

## Changing it
### Adding a new entity type
1. Add a new member to the `EntityType` enum in `enums/entity-type.enum.ts`.
2. Assign a unique numerical value to the new member, ensuring it does not conflict with existing values.
3. Update any consuming code that relies on entity type enumeration to recognize the new value.

## Contracts & pitfalls
- The numerical values assigned to each entity type are fixed and used for serialization; changing them requires updating all dependent systems.
- The value `-1` is reserved for `STATIC` entities.

## Configuration
No configuration.
