# Component Guide for src/ui/index.ts

This file acts as a barrel export, aggregating and re-exporting all public components and modules located within the `src/ui` directory structure.

## Look here to
- Access any specific UI component like `ui-button` or `ui-canvas` from a single entry point.
- Find the consolidated list of available UI primitives for use in application construction.
- Determine which UI modules are exposed by the `src/ui` namespace.

## Not here
- The specific implementation details of any UI component (e.g., how `ui-button` renders).
- The definition or logic of any individual UI module; these are exported from sub-files.

## How it works
### Exporting UI Modules
1. The file imports all modules from sub-paths (e.g., `loading-progress-behaviour`, `ui-button`, `ui-layout`).
2. It then re-exports all members from these imported modules, making them available under the `src/ui` namespace.

## Changing it
### Adding a new UI component
1. Create the new component file (e.g., `src/ui/new-component.ts`).
2. Add `export * from './new-component';` to `src/ui/index.ts`.

## Contracts & pitfalls
- This file serves purely as an aggregation point; it enforces no runtime contracts or logic itself.
- Changes here only affect discoverability, not the behavior of the underlying components.

## Configuration
No configuration.
