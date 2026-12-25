# Inspector Module (`core/inspector/index.ts`)

This file serves as the public entry point for the inspector module, re-exporting related specifications, attributes, and metadata.

## Look here to
- Access the primary inspector metadata object (`INSPECTOR_METADATA`).
- Use the inspector specification logic defined in `inspector-spec`.
- Import inspector-specific attributes used throughout the system.
- Find the function responsible for retrieving the inspector specification (`get-inspector-spec`).

## Not here
- The detailed implementation of the inspector specification logic is in [core/inspector/inspector-spec.md](/core/inspector/inspector-spec.md).
- The definition of inspector attributes is in [core/inspector/inspector-attributes.md](/core/inspector/inspector-attributes.md).
- The specific metadata object is defined in [core/inspector/inspector-metadata.md](/core/inspector/inspector-metadata.md).

## How it works
Definitions only: no runtime flow. This file aggregates exports from `./inspector-spec`, `./inspector-attributes`, `./get-inspector-spec`, and exports `INSPECTOR_METADATA` from `./inspector-metadata`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
