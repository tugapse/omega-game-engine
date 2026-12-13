# SceneEntityBehaviour (`src/interfaces/scene-behaviour.ts`)

This interface defines the contract for entity behaviours that participate in the scene's full lifecycle, including pre/post update and pre/post draw hooks.

## Look here to
- Implement a new behaviour that needs to hook into the scene's update and rendering phases.
- Define the required lifecycle methods for a scene-aware entity behaviour.
- Understand the difference between `EntityBehaviour` and `SceneEntityBehaviour`.

## Not here
- The concrete implementation details of the base behaviour: see [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- How the scene manages or iterates over these behaviours.

## How it works
Definitions only: no runtime flow. This file defines the `SceneEntityBehaviour` interface which extends `EntityBehaviour` and mandates the implementation of `beforeUpdate`, `afterUpdate`, `beforeDraw`, and `afterDraw` methods.

## Changing it
No extension points: change the code directly.

## Contracts & pitfalls
- Any class implementing `SceneEntityBehaviour` must also satisfy all contracts defined in `EntityBehaviour`.
- The `beforeUpdate` method must accept a `number` representing the elapsed time in milliseconds.

## Configuration
No configuration.
