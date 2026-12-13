# EntityType (`enums/entity-type.enum.ts`)

This file defines the enumeration `EntityType`, which provides numerical identifiers for classifying different types of entities within the engine for serialization and identification.

## Look here to
- What are the specific numeric identifiers for light sources (ambient, directional, point, spot)?
- How is the `STATIC` entity type represented numerically?
- Which entity type corresponds to the rendering perspective camera?
- Where are the defined entity types used for scene structure?

## Not here
- The runtime logic for how these entity types are processed or used in the scene ([engine.md](/engine.md)).

## How it works
Definitions only: no runtime flow. This file defines the constant mapping between symbolic entity types (e.g., `LIGHT_AMBIENT`) and their corresponding integer values (e.g., `0`).

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The numerical values are used for serialization and identification; changing an existing value may break compatibility with serialized data.
- The values are fixed and represent the current engine structure; changes require coordination across all systems reading this enum.

## Configuration
No configuration.
