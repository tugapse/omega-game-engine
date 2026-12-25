# ClassType (`enums/class-type.enum.ts`)

This file defines a standardized enumeration (`ClassType`) providing string identifiers for various core components within the Omega Engine, such as Entities, Materials, and Shaders.

## Look here to
- What are the recognized string identifiers for different engine components?
- How do I reference a specific component type like 'Material' or 'Shader' in logic?
- Where is the definitive list of all known class types used by the engine?

## Not here
- Logic for how these types are used or instantiated.
- Definitions for the actual classes corresponding to these types.

## How it works
Definitions only: no runtime flow. This file defines the `ClassType` enum, which maps specific string values (e.g., "Entity", "Material") to represent different structural components of the Omega Engine.

## Changing it
### Adding a new engine component type
1. Add a new member to the `ClassType` enum.
2. Ensure the string value provided matches the expected identifier used elsewhere in the engine.

## Contracts & pitfalls
- The string values defined here must exactly match the identifiers expected by systems that consume this enum.
- Changing the string value of an existing member will break any downstream code relying on the old string.

## Configuration
No configuration.
