# Render Pass Index (`core/render/pass/index.ts`)

This file serves as an aggregation point, exporting the specific render pass implementations available in the `core/render/pass` directory.

## Look here to
- find all available render pass implementations for use in the rendering pipeline
- see which specific pass types are exposed by the `core/render/pass` module
- determine the entry points for geometry and shadow atlas rendering passes

## Not here
- the detailed implementation logic for `shadow-atlas-pass` ([core/render/pass/shadow-atlas-pass.md](/core/render/pass/shadow-atlas-pass.md))
- the detailed implementation logic for `geometry` ([core/render/pass/geometry.md](/core/render/pass/geometry.md))

## How it works
Definitions only: no runtime flow. This file exports all contents from `./shadow-atlas-pass` and `./geometry`.

## Changing it
### Adding a new render pass implementation
1. Create the new pass file (e.g., `new-pass.ts`) in `core/render/pass/`.
2. Add `export * from './new-pass';` to `core/render/pass/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
