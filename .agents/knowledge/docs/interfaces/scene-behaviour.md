# SceneEntityBehaviour (`src/interfaces/scene-behaviour.ts`)

This interface defines the contract for behaviours attached to scene entities that require specific lifecycle hooks before, after, and during rendering.

## Look here to
- What methods must a behaviour implement to be considered a `SceneEntityBehaviour`?
- How do I enforce pre-update logic for an entity behaviour?
- Where are the hooks for drawing logic (`beforeDraw`, `afterDraw`) defined?
- What is the base contract that `SceneEntityBehaviour` extends?

## Not here
- The implementation details of the base behaviour logic: see [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The actual entity or scene management logic that calls these hooks.

## How it works
### Defining the Scene Lifecycle Contract
1. A class must extend `EntityBehaviour` (from [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md)).
2. The class must implement `beforeUpdate(ellapsed: number): void` to run logic before the main update loop.
3. The class must implement `afterUpdate(): void` to run logic after the main update loop.
4. The class must implement `beforeDraw(): void` to run logic before the main draw call.
5. The class must implement `afterDraw(): void` to run logic after the main draw call.

## Changing it
### Adding a new lifecycle hook
1. Add the new method signature (e.g., `onCollision(other: Entity): void`) to `SceneEntityBehaviour`.
2. Update any consuming code or entity implementations that rely on this interface to implement the new method.

## Contracts & pitfalls
- Any class implementing this interface must correctly implement all four lifecycle methods (`beforeUpdate`, `afterUpdate`, `beforeDraw`, `afterDraw`) as defined.
- The `beforeUpdate` method receives the time elapsed since the last frame as a number.
- This interface extends `EntityBehaviour`, meaning all base contracts from that interface must also be satisfied.

## Configuration
No configuration.
