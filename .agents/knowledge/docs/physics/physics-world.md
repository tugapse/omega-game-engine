# PhysicsWorld (`src/physics/physics-world.ts`)

This file manages the entire physics simulation lifecycle, integrating a specific `PhysicsBackend` to handle rigid body dynamics, collisions, and raycasting within the application's scene structure.

## Look here to
- How to configure gravity, fixed time step, or interpolation for the physics simulation?
- Where to register callbacks for collision events (`ContactEvent`) or contact forces (`ContactForceEvent`)?
- How to manually advance the simulation step using `stepOnce()` for testing or replay?
- How to perform a raycast query against the physics world, ignoring specific entities?
- What is the correct flow for adding or removing bodies and colliders to the simulation?

## Not here
- The definition of the underlying physics backend implementation: `PhysicsBackend` ([./physics-backend.md]).
- The structure of entities themselves: `SceneEntity` ([../entities/entity.md]).
- The base class implementation for scene behavior: `EntityBehaviour` ([../behaviours/entity-behaviour.md]).
- The specific interface for scene behavior implementation: `SceneEntityBehaviour` ([../interfaces/scene-behaviour.md]).

## How it works
### Simulation Step Flow
1. `step(elapsed)` is called, accumulating time into `accumulator`.
2. A `while` loop executes `stepOnce()` as long as `accumulator` is greater than or equal to `fixedTimeStep` and `maxSubSteps` has not been reached.
3. Inside `stepOnce()`:
    a. `flush()` is called to process pending bodies and colliders into the backend.
    b. Step listeners are invoked with `fixedTimeStep`.
    c. Kinematic bodies are updated in the backend using `world.setKinematicTarget`.
    d. `world.step(this.fixedTimeStep)` advances the simulation.
    e. Dynamic bodies' previous poses are saved, and current poses are retrieved from the backend via `world.getBodyPose`.
    f. Events are dispatched via `dispatchEvents()`.
    g. Transforms are written back to entities via `writeTransforms(1)`.
4. After the loop, `writeTransforms` is called using the remaining `accumulator` divided by `dt` if interpolation is enabled.

### Entity Integration Flow
1. Entities register their physics components (`RigidBodyBehaviour`, `ColliderBehaviour`) with the `PhysicsWorld` instance.
2. When `flush()` is called, pending bodies are created via `createBody()`, which calls `world.createBody()`.
3. Pending colliders are grouped by their associated body and created via `createCollider()`, which calls `world.createCollider()`.
4. During `stepOnce()`, the resulting body poses are read from the backend and applied to the entity transforms via `writeTransforms()`.

## Changing it
### Adjusting Simulation Timing
1. Modify `fixedTimeStep` in the constructor options to change the simulation tick rate.
2. Adjust `maxSubSteps` in the constructor options to control how many steps can run in one frame.
3. Change `timeScale` property to implement slow motion or speed-up effects globally.

### Modifying Body/Collider Creation Logic
1. To change how mass is calculated for static colliders, modify the logic within `createCollider` where `shareOfMass` is determined.
2. To change how local offsets are translated to world space for a collider, modify the calculation inside `createCollider` involving `vec3.transformQuat` and `body._rotation`.

## Contracts & pitfalls
- Bodies and colliders must be set up *before* the next call to `step()` or `flush()`, as creation happens at the start of the next step.
- If `maxSubSteps` is reached, the remaining time in `accumulator` is capped to `dt`, preventing the simulation from falling too far behind in a single frame.
- `PhysicsWorld.main` must be set correctly upon construction; if multiple instances are created, only the first one will be referenced by `PhysicsWorld.main`.
- When removing a body (`_removeBody`), all associated colliders must be cleaned up from the `this.colliders` map to prevent stale handles.

## Configuration
No configuration.
