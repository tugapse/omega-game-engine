# DephFunction (`enums/gl/deph-function.enum.ts`)

This file defines an enumeration mapping standard depth testing comparison functions used in WebGL rendering contexts.

## Look here to
- What are the available depth comparison modes for WebGL rendering?
- How do I specify that a fragment should always pass the depth test?
- Which constant corresponds to "less than or equal to" in depth testing?

## Not here
- The actual implementation of WebGL rendering or context setup.
- Logic for deciding which depth function to use; this file only provides the constants.

## How it works
Definitions only: no runtime flow. This file defines the `DephFunction` enum, which maps named constants (e.g., `Less`, `Greater`) to corresponding constant values from `WebGL2RenderingContext`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
The values in this enum are directly tied to the constants exposed by `WebGL2RenderingContext`. Changing these mappings requires knowledge of the underlying WebGL specification.

## Configuration
No configuration.
