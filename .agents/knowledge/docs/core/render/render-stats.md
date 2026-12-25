# RenderStats (`src/core/render/render-stats.ts`)

This file manages and aggregates rendering statistics, specifically tracking draw calls and triangle counts categorized by different render groups or shadow map types for a single frame.

## Look here to
- How to reset the frame statistics before a new frame begins.
- Where to increment the count for a specific rendering group or shadow map.
- How to retrieve the list of rendering groups sorted by triangle count.
- How to calculate the total draw calls and triangles across all groups for the current frame.

## Not here
- The definition of what constitutes a `SceneEntity` or its behavior methods ([entities/entity.md]).
- The implementation details of the `RendererBehaviour` used to extract stats ([behaviours/renderer/renderer-behaviour.md]).

## How it works
### Resetting Frame Stats
1. Call `renderStats.reset()` to clear the internal `counts` Map, starting the statistics accumulation for a new frame.

### Accumulating Entity Stats
1. Call `renderStats.addEntities(entities, group)` to process a list of `SceneEntity` objects.
2. For each entity, retrieve its `RendererBehaviour` (`r = e.getBehaviour(RendererBehaviour)`).
3. If the behaviour exists and `r.isEmpty` is false, call `renderStats.add(group ?? r.statsGroup, 1, r.trianglesDrawn)` using the entity's group or a provided group, 1 draw, and the entity's triangle count.

### Adding Raw Counts
1. Call `renderStats.add(group, draws, triangles)` to directly increment the count for a given `group`.
2. If `draws` is zero, the call is ignored.
3. If the `group` does not exist in `counts`, a new entry is created with the provided `draws` and `triangles`.
4. Otherwise, the existing counts for that group are updated by adding the new `draws` and `triangles`.

## Changing it
### Modifying how entity statistics are collected
1. Change the logic inside `addEntities` to alter which entities are processed or how the group is determined.
2. If changing the group logic, ensure the `group ?? r.statsGroup` fallback remains consistent with expected usage patterns.
3. If changing the data used, ensure the `RendererBehaviour` exposes the necessary values (`trianglesDrawn`).

## Contracts & pitfalls
- The `addEntities` method relies on `SceneEntity.getBehaviour(RendererBehaviour)` returning a valid behaviour object with a non-empty state to contribute to counts.
- The `add` method explicitly ignores calls where `draws` is falsy (e.g., 0).
- The `groups` getter returns results sorted descending by `triangles`.

## Configuration
No configuration.
