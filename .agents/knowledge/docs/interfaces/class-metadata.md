# ClassMetadata (`interfaces/class-metadata.ts`)

This file defines the `ClassMetadata` interface, which standardizes the structure used to describe and locate classes within the engine.

## Look here to
- What structure must be used to track a class's name, type, and location?
- How is the `ClassType` enum referenced when describing a class?
- Where is the standardized metadata structure for engine classes defined?

## Not here
- The specific enumeration values for class types are defined in [enums/class-type.enum.md](/enums/class-type.enum.md).
- The overall engine execution flow is described in [engine.md](/engine.md).

## How it works
Definitions only: no runtime flow. This file defines the `ClassMetadata` interface, which requires a `name` (string), `type` (ClassType), and `path` (string) for any class metadata object.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- The `type` property must conform to the values defined in `ClassType` from [enums/class-type.enum.md](/enums/class-type.enum.md).
- The `path` property must accurately reflect the file location of the class.

## Configuration
No configuration.
