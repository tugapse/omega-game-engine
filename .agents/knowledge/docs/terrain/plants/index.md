# Plant Modules Index (`src/terrain/plants/index.ts`)

This file aggregates and re-exports all core plant-related modules within the terrain system.

## Look here to
- access the main entry point for plant-related components
- see which specific plant modules are available for use
- find the consolidated list of plant features

## Not here
- detailed implementation logic for `plant-group` or `plant-cells` ([terrain/plants/plant-group.md](/terrain/plants/plant-group.md)).
- configuration settings specific to plant rendering or growth.

## How it works
Definitions only: no runtime flow. This file serves purely as an aggregation point, re-exporting contents from `./plant-group`, `./plant-cells`, `./plant-batch`, and `./plant-field`.

## Changing it
### Adding a new plant module
1. Create the new plant module file (e.g., `new-plant.ts`).
2. Add `export * from './new-plant';` to `src/terrain/plants/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
