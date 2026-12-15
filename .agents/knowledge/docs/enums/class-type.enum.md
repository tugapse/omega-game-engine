# ClassType Enum (`enums/class-type.enum.ts`)

This file defines the standardized string identifiers used across the Omega Engine to categorize various core components like Entities, Materials, and Shaders.

## Look here to
- Add a new, specific component type identifier to the engine's classification system.
- Determine the exact string identifier for a known component type (e.g., "Material").
- Find the canonical list of all recognized component types used by the engine.

## Not here
- Logic for how these types are used or validated during runtime.
- Definitions of the actual classes corresponding to these types.

## How it works
Definitions only: no runtime flow. This file exports a single enumeration, `ClassType`, which maps specific component types to fixed string values.

## Changing it
### Adding a new component type
1. Add a new member to the `ClassType` enum, using a descriptive name and its corresponding string value.
2. Ensure any consuming systems that rely on this type are updated to handle the new identifier.

## Contracts & pitfalls
- The string values defined in `ClassType` are the canonical identifiers used throughout the engine; changing them requires updating all dependent code.
- Consumers must use the exact string values defined here; typos will result in unrecognized component types.

## Configuration
No configuration.
