# Input System (`src/input/index.ts`)

This file serves as the unified entry point and barrel export for the entire input system, aggregating core logic, types, and specific Nintendo Switch controller implementations.

## Look here to
- Access the core input action definitions and types.
- Use the input map serialization and evaluation logic.
- Integrate Nintendo Switch controller support via WebHID or Gamepad API fallback.
- Find the main `input-system` interface.

## Not here
- Specific implementation details of the `switch-webhid-transport` or `switch-controller-manager`.
- The definition of individual input actions; see `input-actions-types`.
- The logic for how input maps are serialized; see `input-map-serializer`.

## How it works
Definitions only: no runtime flow. This file aggregates exports from several submodules to provide a single public API surface for the input system.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
The system relies on the correct implementation and export structure of all referenced submodules (e.g., `input-system`, `switch-hid-protocol`). Changes to any dependency's public interface will require corresponding updates here.

## Configuration
No configuration.
