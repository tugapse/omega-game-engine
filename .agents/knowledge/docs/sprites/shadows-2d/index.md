# Shadows-2D Index (`sprites/shadows-2d/index.ts`)

This file acts as a barrel export, aggregating all public components from the shadows-2d module into a single entry point.

## Look here to
- Access the core area logic for 2D shadows.
- Import the light source definitions for 2D shadows.
- Use the state management components for 2D shadows.
- Utilize the rendering pass functionality for 2D shadows.

## Not here
- The specific implementation details of shadow areas are in [sprites/shadows-2d/shadows-2d-area.md](/sprites/shadows-2d/shadows-2d-area.md).
- Light definitions are located in [sprites/shadows-2d/shadows-2d-lights.md](/sprites/shadows-2d/shadows-2d-lights.md).
- State management logic is detailed in [sprites/shadows-2d/shadows-2d-state.md](/sprites/shadows-2d/shadows-2d-state.md).
- The rendering pass logic is in [sprites/shadows-2d/shadows-2d-pass.md](/sprites/shadows-2d/shadows-2d-pass.md).

## How it works
Definitions only: no runtime flow. This file exports all public symbols from the four constituent modules: `shadows-2d-area`, `shadows-2d-lights`, `shadows-2d-state`, and `shadows-2d-pass`.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
