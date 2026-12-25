# Component Guide for ui/index.ts

This file serves as the primary barrel export for the entire UI module, aggregating exports from numerous specific UI component and utility files.

## Look here to
- Find all available UI components and utilities to use in a new screen.
- See the complete list of exported UI primitives like `ui-button` or `ui-slider`.
- Determine which specific UI feature is available by checking the exported modules.

## Not here
- Implementation details for any specific UI component (e.g., how `ui-button` renders).
- Logic for how a specific UI element interacts with the application state.
- Configuration settings for the UI system.

## How it works
### Exporting UI Modules
1. The file imports all modules from `./safe-area` through `./ui-tween`.
2. It then re-exports all contents from these imported modules, making them available under the root `ui` namespace.

## Changing it
### Adding a new UI component
1. Create the new component file (e.g., `ui-new-component.ts`).
2. Add `export * from './ui-new-component';` to `ui/index.ts`.

## Contracts & pitfalls
- This file is purely an aggregation layer; it imposes no runtime contracts or logic itself.
- Changes here affect the public API surface of the entire UI module.

## Configuration
No configuration.
