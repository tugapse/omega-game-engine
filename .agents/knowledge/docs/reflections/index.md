# Reflections Index (`src/reflections/index.ts`)

This file acts as a barrel export, aggregating and exposing all reflection-related modules from the `reflections` directory.

## Look here to
- access the main entry points for cube views, targets, and filters
- find the definitions for ambient harmonics or reflection units
- import specific probe types like `ReflectionProbe` or `ActiveProbes`
- locate the scheduling logic for probes (`ProbeSchedule`)

## Not here
- the specific implementation details of `CubeViews` or `ReflectionProbe` ([reflections/cube-views.md](/src/reflections/cube-views.md), [reflections/reflection-probe.md](/src/reflections/reflection-probe.md))
- the logic for how `SkyLight` interacts with reflection data ([reflections/sky-light.md](/src/reflections/sky-light.md))

## How it works
Definitions only: no runtime flow. This file aggregates exports from several sibling modules, making them available under the `reflections` namespace.

## Changing it
### Adding a new reflection module
1. Create the new module file (e.g., `new-feature.ts`) in the `src/reflections/` directory.
2. Add `export * from './new-feature';` to `src/reflections/index.ts`.

## Contracts & pitfalls
No special contracts.

## Configuration
No configuration.
