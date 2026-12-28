# Post-processing/index.ts (post-processing/index.ts)

This file acts as an aggregation point, exporting all specific post-processing modules and passes available within the post-processing pipeline.

## Look here to
- find all available post-processing passes for inclusion in the pipeline
- see the complete list of post-processing features available for configuration
- locate the entry points for specific effects like bloom or depth-of-field

## Not here
- the implementation details of any specific pass (e.g., bloom or color-balance)
- the logic for how these passes are chained together in a rendering sequence

## How it works
Definitions only: no runtime flow. This file exports all contents from `./post-look`, `./post-process-volume`, `./post-volumes`, `./color-balance`, `./post-targets`, `./bloom-pass`, `./final-pass`, `./occlusion-pass`, `./depth-of-field-pass`, `./auto-exposure-pass`, `./color-table-image`, and `./color-tables`.

## Changing it
### Adding a new post-processing pass
1. Create the new pass file (e.g., `new-pass.ts`) in the `post-processing` directory.
2. Add `export * from './new-pass';` to `post-processing/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
