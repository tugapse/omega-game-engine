# PhysicsWorld (`src/physics/physics-world.ts`)

This file manages the entire physics simulation loop, integrating rigid bodies and colliders into a backend physics engine and exposing simulation control and event hooks.

## Look here to
- How to configure the simulation's gravity, fixed time step, or interpolation behavior.
- Where to register listeners for contact events or contact forces.
- How to manually advance the simulation using `step(elapsed)` or `stepOnce()`.
- How to add or remove bodies and colliders dynamically during the simulation cycle.
- How to perform a raycast query against the current physics world state.

## Not here
- The definition of individual rigid bodies or colliders: these are managed by `RigidBodyBehaviour` and `ColliderBehaviour`.
- The implementation details of the underlying physics engine: this is abstracted by the `PhysicsBackend` interface.
- The definition of scene entities: entities are managed via `SceneEntity` and `EntityBehaviour` ([behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md)).

## How it works
### Simulation Step Flow
1. The simulation advances via `step(elapsed)`: The `accumulator` is updated by `elapsed` multiplied by `timeScale`.
2. A `while` loop runs as long as `accumulator` is greater than or equal to `fixedTimeStep` and `maxSubSteps` has not been reached.
3. Inside the loop, `stepOnce()` is called:
    a. `flush()` is called to create pending bodies and colliders in the world.
    b. `stepListeners` are notified with `fixedTimeStep`.
    c. Kinematic bodies are set as targets in the backend world.
    d. `world.step(this.fixedTimeStep)` advances the physics simulation.
    e. Dynamic bodies' previous positions/rotations are saved, and current poses are retrieved from the world.
    f. `dispatchEvents()` fires contact and force events.
    g. `writeTransforms(1)` updates entity transforms to the new state.
    h. The `accumulator` is reduced by `fixedTimeStep`.
4. After the loop, if `maxSubSteps` was hit, the `accumulator` is capped at `fixedTimeStep`.
5. `writeTransforms()` is called using the interpolation factor (`accumulator / dt`) to smooth motion between steps.

### Single Step Flow
1. `stepOnce()` is called:
    a. `flush()` creates pending bodies and colliders.
    b. `stepListeners` are notified with `fixedTimeStep`.
    c. Kinematic bodies are set as targets in the backend world.
    d. `world.step(this.fixedTimeStep)` advances the physics simulation.
    e. Dynamic bodies' previous positions/rotations are saved, and current poses are retrieved from the world.
    f. `dispatchEvents()` fires contact and force events.
    g. `writeTransforms(1)` updates entity transforms to the new state.

### Entity Update Flow
1. `beforeUpdate(elapsed)` is called: If `paused` is false, `step(elapsed)` is executed.

## Changing it
### Adjusting Simulation Timing and Interpolation
1. Modify `fixedTimeStep` or `maxSubSteps` in the constructor options to change simulation granularity or stability limits.
2. Change the `interpolate` flag in options to disable smooth motion interpolation between steps.
3. Adjust `timeScale` to control the speed of the simulation relative to real time.

### Modifying Body/Collider Creation Logic
1. To change how mass is shared among colliders attached to the same body, modify the mass calculation within `createCollider` when `body` is present.
2. To change how a body is initialized, modify the parameters passed to `this.world.createBody` inside `createBody`.

## Contracts & pitfalls
- Bodies and colliders are created at the start of the *next* step (or via `flush`); transforms must be set *before* the step call.
- `stepOnce()` assumes no interpolation and forces a full state update (`writeTransforms(1)`).
- `flush()` groups pending colliders by their associated body handle; if a collider has no associated body, it is grouped under `null`.
- The `raycast` function queries the world state *as of the last step*; newly added colliders are not visible until the next step.
- `destroy()` must be called to free the backend world; calling it multiple times is safe due to the `gone` flag.

## Configuration
gravity: Controls the gravitational acceleration vector applied to the world. Default: [0, -9.81, 0].
fixedTimeStep: Determines the duration of each fixed physics simulation step. Default: 1/60.
maxSubSteps: Limits the maximum number of physics steps taken in a single frame update. Default: 5.
interpolate: Determines if smooth motion interpolation should be used when writing back transforms. Default: true.
timeScale: Multiplies the time input to `step()`, controlling simulation speed. Default: 1.
