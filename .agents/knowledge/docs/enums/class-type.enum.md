# ClassType enum (`enums/class-type.enum.ts`)

This file defines a set of string enumerations representing distinct types of classes within the application's domain model.

## Look here to
- Add a new recognized class type to the system.
- Determine the valid types for a component or asset.
- Check if a given object conforms to a specific class type.

## Not here
- Logic for how a class type is used or processed.
- Definitions of the classes themselves (e.g., `Entity`, `Mesh`).

## How it works
Definitions only: no runtime flow. This file defines the fixed set of string constants available in `ClassType`.

## Changing it
### Adding a new class type
1. Add the new type name and its corresponding string value to the `ClassType` enum in `enums/class-type.enum.ts`.
2. Update any consuming logic or registries that rely on this enum to recognize the new type.

## Contracts & pitfalls
- The string values defined in `ClassType` must match the expected string representations used by serialization or downstream systems.
- Adding a new type requires updating all code paths that consume this enum to handle the new value.

## Configuration
No configuration.
