# ParticleSimulation (`src/particles/particle-simulation.ts`)

This file manages the entire lifecycle of a particle system, handling simulation steps, emission, collision detection, and visual state updates over time.

## Look here to
- How to advance the simulation frame-by-frame using `advance(seconds, matrix)`?
- Where to modify the particle system's behavior based on time or position using `ParticleListener`?
- How to reset the simulation state completely, including random seed and particle count, using `restart(matrix, each)`?
- What controls the maximum number of particles allowed in the system?
- How to inject custom forces or gravity into the simulation via `ParticleSettings`?

## Not here
- The definition of a particle's color structure: found in [core/color.md](/core/color.md).
- The implementation of random number generation based on a seed: found in [core/seeded-random.md](/core/seeded-random.md).
- The specific geometry used for particle emission: found in [./emission-shape.md](/src/particles/emission-shape.md).

## How it works
### Advancing by Frame
1. `advance(seconds, matrix)` is called, accumulating time into `this.ahead`.
2. The number of simulation steps (`steps`) is calculated based on `this.ahead` and `PARTICLE_STEP`, capped at `MOST_STEPS`.
3. `this.ahead` is adjusted to reflect the time consumed by the steps.
4. `this.run(steps, matrix)` is called to execute the simulation steps.
5. The function returns `true` if particles exist or if any steps were executed.

### Skipping Time
1. `skip(seconds, matrix, each)` calculates the required steps by dividing `seconds` by `PARTICLE_STEP` and rounding.
2. `this.run(Math.round(seconds / PARTICLE_STEP), matrix, each)` executes the simulation for the calculated number of steps.

### Running Simulation Steps
1. `run(steps, matrix, each)` first calls `this.fit()` to ensure buffer capacity.
2. It calculates the movement vector (`moved`) between the previous frame's position (`this._last`) and the current frame's position (`to`).
3. `this.stand(matrix)` updates the internal transformation matrices (`this._place`, `this._turn`).
4. `this.findPull()` calculates the gravitational and push forces acting on particles.
5. A loop iterates from $i=1$ to `steps`:
    a. `this.live()` updates the state of all existing particles for one time step.
    b. If the simulation is not stopped, `this._emitter.step(PARTICLE_STEP, moved)` generates new particles.
    c. For each newly born particle, its initial position is interpolated between the previous and current frame's positions based on its birth time within the step.
    d. The optional callback `each?.()` is executed.
6. Finally, `this._last` is updated to the current frame's position (`to`).

### Particle State Update (`live`)
1. `live()` calculates the gravitational pull (`gx, gy, gz`) based on `this._pull` and `PARTICLE_STEP`.
2. Particles whose age exceeds their life are marked for death, and if trails are enabled, `this.trails.end()` is called before the particle is removed from the buffer.
3. Particle positions are updated by applying the calculated forces (including drag, controlled by `keep`) and wind forces.
4. If collision is enabled, `this._collision.step()` is called, potentially triggering the `ParticleMoment.Bounce` listener event.
5. If the listener requests `ParticleMoment.Life`, all living particles trigger this event.
6. `this.trails.step()` updates the trail visualization for all particles.

### Particle Emission (`bear`)
1. `bear()` attempts to add a new particle to the buffer using `b.add()`. If capacity is reached, it returns `false`.
2. Emission shape sampling (`EmissionShape.sample`) determines the initial direction (`at`, `way`) based on `this._settings.shape`.
3. Initial position (`at`) and velocity (`way`) are transformed based on whether the system is in `ParticleSpace.World` or local space, potentially incorporating `options.origin` and `options.push`.
4. The particle's state (position, velocity, age, life, size, color) is initialized in the buffer using values sampled from `ParticleValue` based on the emitter's progress (`now`).
5. The listener is notified of `ParticleMoment.Birth`.

## Changing it
### Modifying Gravity or External Forces
1. Adjust the `forces.gravity` value within `ParticleSettings` passed to the constructor.
2. Modify the `forces.push` vector within `ParticleSettings` to change the constant external push applied during `findPull()`.
3. If the force application needs to be conditional, modify the logic inside `findPull()` to check `this._settings.space`.

### Changing Particle Lifetime or Size Curves
1. Modify the `ParticleSettings` structure to include new parameters for life or size curves.
2. Update the `ParticleValue` sampling logic within `bear()` to use these new parameters when calculating `b.life[i]` or `b.size[i]`.
3. Ensure the `ParticleSettings` structure passed to `ParticleEmitter` is updated if the curve logic depends on emitter state.

## Contracts & pitfalls
- The simulation relies on `PARTICLE_STEP` being a fixed, small time increment for stable integration; changing this requires recalculating all derived time values.
- `this._place` and `this._turn` must be correctly updated by `this.stand(matrix)` before `this.findPull()` and `this.live()` are called to ensure correct coordinate transformations.
- If `ParticleSpace` is set to `ParticleSpace.Local`, the transformation logic in `enter()` relies on the inverse of `this._place` being correctly calculated via `mat4.invert(back, this._place)` when `direction` is false.
- The `ParticleListener` contract requires implementing `wants(when)` to correctly gate events like `ParticleMoment.Bounce` before collision steps occur.

## Configuration
No configuration.
