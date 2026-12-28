# ParticleTrails (`src/particles/particle-trails.ts`)

This file manages the storage, updating, and rendering data for particle trails, allowing trails to persist even after their originating particles are gone.

## Look here to
- How do I adjust the maximum number of trails that can be tracked simultaneously?
- Where do I modify the geometry layout used for rendering trail pieces?
- How can I control whether a particle trail persists after the particle dies?
- What is the flow for updating trail geometry when particle positions change?
- How is the trail data structure resized when particle settings change?

## Not here
- The definition of a particle's position, velocity, or age: found in `ParticleBuffer`.
- The specific color gradient definitions: found in `./color-gradient.ts` (via `ColorGradient`).
- The core particle simulation step logic: found in `./particle-step.ts` (via `STEP`).

## How it works
### Initializing/Resizing Trail Data
1. `fit(b: ParticleBuffer, trails: ParticleTrailSettings)` is called first if the required data size changes (based on `trails.points` and `b.capacity`).
2. If a resize is needed, new arrays (`_x`, `_y`, `_z`, `_time`, `_head`, `_count`, etc.) are allocated.
3. All existing particles are re-registered using `begin(b, i)` into the new structure.

### Particle Birth and Death
1. `begin(b: ParticleBuffer, i: number)` is called when a particle is born, assigning it a free trail slot (`t`) and setting its state to `Place.Followed`.
2. `end(b: ParticleBuffer, i: number, s: ParticleSettings)` is called when a particle dies; if `s.trails.outlive` is true, the trail is updated with the final position and marked as `Place.Left`.

### Stepping and Updating Trails
1. `step(b: ParticleBuffer, s: ParticleSettings)` is the main update loop, executed after particles move.
2. It checks if trails are enabled via `s.trails.enabled`; if not, it clears the trails if they exist.
3. `fit(b, trails)` is called to ensure the data structure is sized correctly for the current settings.
4. The internal clock (`_clock`) is advanced by `STEP`.
5. The code iterates through all particles (`b.count`), and if a trail exists (`t >= 0`), it checks if the time elapsed since the last recorded point is greater than `apart` (a calculated interval based on `trails.life` and `_ring`). If so, `put(t, ...)` records a new point.
6. A second loop checks for trails marked `Place.Left` and drops them if the elapsed time exceeds `long` (trail life).

### Rendering Data Generation
1. `write(b: ParticleBuffer, s: ParticleSettings, ahead: number)` is the entry point for rendering data.
2. It first calls `readColors(s)` to populate the aged color lookup tables.
3. It iterates through all particles: if a trail exists, it calls `note(b, i, b.trail[i], s)` to record the particle's current size and color into the trail's data structure.
4. It then iterates through all particles again, and for each, it calls `ribbon(b.trail[i], ...)` to generate the geometric points (`this.data`) and color data for the trail segments.
5. Finally, it calls `aim()` to calculate the necessary offsets for smooth rendering connections.

## Changing it
### Modifying Trail Persistence Logic
1. Change the condition in `end(b: ParticleBuffer, i: number, s: ParticleSettings)` to alter when `this.drop(t)` is called, specifically by changing the check on `!s.trails.outlive`.

### Adjusting Trail Geometry and Capacity
1. Modify the calculation of `points` or `b.capacity` within `fit(b: ParticleBuffer, trails: ParticleTrailSettings)` to change the maximum number of points or the internal ring size.
2. If changing the required size, ensure that the initialization of `_ring` and the allocation of arrays (`_x`, `_y`, `_z`, etc.) within `fit` correctly reflect the new dimensions.

### Changing How Trail Points are Generated
1. Modify the logic inside `ribbon(t: number, trails: ParticleTrailSettings, ahead: number, chance: number)` to alter how the interpolation (`part`) or the calculation of the segment endpoints is performed.

## Contracts & pitfalls
- The `_ring` value dictates the indexing logic in `put` and `ribbon`; changing it requires recalculating related array sizes.
- `this.data` must be large enough to hold `(b.count + this._end) * (this._ring + 1) * FLOATS` elements before `write` is called.
- `Place.Left` trails are dropped only after their age exceeds `long` (defined by `trails.life` or `STEP`), so premature dropping will cause visual gaps.
- The `aim()` function assumes that points are generated sequentially and relies on the structure established by `ribbon` for correct offset calculation.

## Configuration
No configuration.
