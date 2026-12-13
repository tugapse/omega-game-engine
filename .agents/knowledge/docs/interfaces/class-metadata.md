# ClassMetadata (`src/interfaces/class-metadata.ts`)

This file defines the `ClassMetadata` interface, which structures information about a class within the system.

## Look here to
- What structure should I use when describing a class found in the repository?
- How do I represent the type of a class being processed?
- What fields are required when passing class information around?

## Not here
- The specific enumeration values for class types are defined in [enums/class-type.enum.md](/enums/class-type.enum.md).

## How it works
Definitions only: no runtime flow. This file defines the `ClassMetadata` interface structure.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The `type` field must conform to the values defined in `ClassType`.
- The `path` field must accurately reflect the location of the class.

## Configuration
No configuration.
