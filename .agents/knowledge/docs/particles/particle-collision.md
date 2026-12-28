# ParticleCollision (`src/particles/particle-collision.ts`)

This file manages the physical simulation of particle interactions, specifically handling collisions with the ground or scene colliders, and determining particle trajectories using raycasting.

## Look here to
- How to implement particle bouncing logic for particles moving on the floor?
- Where is the logic to check for collisions against scene colliders?
- How can I modify the particle's velocity after a collision event?
- How is the particle's collision plane updated after a raycast?
- What controls the turning/spinning behavior of particles after impact?

## Not here
- The definition of a particle's state or buffer structure is in [./particle-buffer.ts](/src/particles/particle-buffer.md).
- Particle movement parameters like friction and bounce are defined in [./particle-settings.ts](/src/particles/particle-settings.md).
- The raycasting function signature is defined by the `ParticleRay` type, which relies on external raycasting implementations.

## How it works
### Particle collision step (Ground or Collider)
1. The `step` method determines if the simulation is operating in world space (`inWorld`) and if the collision is on the floor (`onFloor`).
2. If `onFloor` is true, `ParticleCollision.enter` is called to establish the floor plane.
3. If not on the floor, `this.look` is called to perform raycasting against scene colliders.
4. The code iterates through all particles in `b`.
5. For each particle, it calculates the distance to the collision plane (or ground plane) using `above`. If `inside <= 0`, the particle is considered to be inside the surface and is skipped.
6. The particle's position is adjusted by `inside` along the normal vector (`nx, ny, nz`).
7. The component checks the particle's velocity projection (`into`) against the `REST` threshold.
8. If `into < 0` (moving into the surface), velocity components are adjusted based on `keep` (friction/bounce) and `away` (bounce impulse).
9. If a collision occurred (`hits` is true), `ParticleCollision.slowSpin` is called, and the particle's age is advanced, potentially triggering the `bounced` callback.

### Raycasting for Scene Colliders
1. The `look` method iterates over particles, respecting a turn-based system controlled by `this._next` and `left`.
2. For each particle, the ray origin (`from`) and direction (`way`) are calculated, incorporating particle velocity, wind, and `pull` forces. Transformations are applied if `inWorld` is false.
3. The ray is cast using the provided `ray!` function, checking for a hit within a calculated distance.
4. If a hit occurs, `ParticleCollision.enter` is called to calculate the plane equation in particle space.
5. The particle's plane parameters (`planeX`, `planeY`, `planeZ`, `planeAt`) are updated with the results from `ParticleCollision.enter`.

### Plane Transformation
1. `ParticleCollision.enter` transforms the collision normal and distance (`at`) from world space to particle space using the provided transformation matrix `m` and checking the `inWorld` flag.

## Changing it
### Adjusting Ground Collision Behavior
1. Modify the `REST` constant to change the minimum speed required for a particle to bounce off the floor.
2. Adjust `keeps` calculation within `step` to change the friction/damping applied during floor contact.
3. If the floor plane needs to be calculated differently, modify the call to `ParticleCollision.enter` in `step`.

### Changing Raycast Lookahead Distance
1. Modify the `LOOK` constant to change how far ahead particles look for scene colliders.
2. Adjust the calculation of `drop` within `look` if the lookahead needs to account for different force profiles.

## Contracts & pitfalls
- The `step` method relies on `ParticleBuffer` containing valid, non-zero collision plane data (`nx`, `ny`, `nz`) if `onFloor` is false, otherwise, it relies on the raycasting in `look`.
- `ParticleCollision.enter` assumes that if `inWorld` is true, the input plane parameters (`nx, ny, nz, at`) are already in world space and should be copied directly.
- The turn-taking logic in `look` (`this._next`, `left`) dictates that only a subset of particles check for collisions per frame, which is a deliberate performance optimization.
- The velocity update in `step` applies damping (`keep`) and impulse (`away`) based on the collision type (`hits`), which must be consistent with the physics model.

## Configuration
No configuration.
