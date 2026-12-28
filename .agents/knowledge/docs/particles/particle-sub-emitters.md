# ParticleSubEmitters (`particles/particle-sub-emitters.ts`)

This file implements `ParticleSubEmitters`, a system that allows one particle system to request and spawn particles from other particle systems based on specific timing moments.

## Look here to
- How to register a `ParticleReceiver` system to be spawned by this emitter.
- Where to modify the logic for calculating particle counts when spawning during `ParticleMoment.Life`.
- How to synchronize the list of target receivers (`T`) based on entity states.
- What the `ParticleReceiver` interface requires for a system to be spawned by this component.

## Not here
- The definition of a particle system itself: see `ParticleSimulation`.
- The specific logic for particle emission options: see `ParticleEmitOptions`.
- The definition of particle moments: see `ParticleMoment`.

## How it works
### Initializing the Emitter
1. The `ParticleSubEmitters` constructor takes a function to access the current `ParticleSimulation` and a function `_find` to locate a target `ParticleReceiver` given an entity name.
2. The `sync(rows: readonly ParticleSubEmitter[])` method iterates over provided `rows`, attempts to resolve the target `T` using `_find`, and populates the internal `_rows` array, simultaneously building a bitmask in `_moments` based on the `row.when` for quick checking.

### Triggering Emission (`happened`)
1. When `happened(when: ParticleMoment, i: number)` is called, it first checks if the current moment (`when`) is registered in `_moments` using `wants(when)`.
2. If the moment is wanted, it retrieves the current `ParticleSimulation` and its buffer data.
3. It iterates over all internal rows (`_rows`). If a row matches the current `when`, it calculates the emission count:
    - If `when` is `ParticleMoment.Life`, it calls `ParticleSubEmitters.along` to determine the count based on age/life/chance.
    - If `when` is not `ParticleMoment.Life`, it calls `ParticleSubEmitters.many` to determine the count.
4. If the calculated count is greater than zero, it constructs `ParticleEmitOptions` using simulation data (position, velocity, tint).
5. If `when` is not `ParticleMoment.Life`, the target `to.receive(count, options)` is called directly.
6. If `when` is `ParticleMoment.Life`, the emission is spread across the step by calling `to.receive(1, ...)` for each particle in the calculated count, adjusting the origin position incrementally.

### Simulation Step (`follow`)
1. The `follow()` method iterates over `_rows` and calls `to.follow()` on each target receiver, ensuring all linked systems advance their simulation step.

## Changing it
### Modifying how particle count is calculated during `ParticleMoment.Life`
1. Modify the logic inside `happened` where `when === ParticleMoment.Life` to change how `ParticleSubEmitters.along` is called or how the resulting count is used.
2. If the calculation relies on new inputs, ensure the `ParticleReceiver` interface or the data provided by `ParticleSimulation` supports them.

### Changing the emission behavior for non-Life moments
1. Modify the `happened` method to alter the call to `ParticleSubEmitters.many` or the construction of `ParticleEmitOptions` when `when !== ParticleMoment.Life`.
2. Ensure the resulting `count` is still validated against `count <= 0` before calling `to.receive`.

## Contracts & pitfalls
- The `ParticleReceiver` implementation must correctly handle `receive(count, options)`, `settle()`, `restart()`, and `follow()` calls made by this component.
- The `sync` method relies on `_find(row.entity)` successfully resolving to a valid `T` instance; if `_find` returns null, the row is silently skipped.
- The `happened` method assumes that if `when === ParticleMoment.Life`, the emission should be spread across the step using `PARTICLE_STEP` for positional interpolation.
- The `follow` method relies on the assumption that if a receiver is found in multiple rows, calling `to.follow()` multiple times is safe (the code iterates over `_rows` and checks for duplicates to avoid redundant calls, but this logic is complex).

## Configuration
No configuration.
