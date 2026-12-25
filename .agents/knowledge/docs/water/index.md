# Water Component Guide (`src/water/index.ts`)

This file acts as a barrel export, aggregating all primary modules related to water simulation and rendering within the repository.

## Look here to
- Include all water-related components (e.g., `water-mesh`, `water-shader`) into a single entry point.
- Access the core water simulation logic, such as `water-behaviour` or `water-waves`.
- Import specific water features like `underwater-effect` or `water-sheet`.

## Not here
- Detailed implementation logic for any specific water feature (e.g., wave calculation or shader setup).
- Configuration settings specific to water rendering or physics.

## How it works
### Barrel Exporting Modules
1. The file exports all contents from `./underwater-effect`.
2. The file exports all contents from `./water-behaviour`.
3. The file exports all contents from `./water-mesh`.
4. The file exports all contents from `./water-shader`.
5. The file exports all contents from `./water-waves`.
6. The file exports all contents from `./underwater-source`.
7. The file exports all contents from `./water-sheet`.
8. The file exports all contents from `./water-volume-behaviour`.

## Changing it
### Adding a new water module
1. Create the new module file (e.g., `src/water/new-feature.ts`).
2. Add `export * from './new-feature';` to `src/water/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
