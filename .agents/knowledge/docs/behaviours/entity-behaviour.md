# EntityBehaviour (`src/behaviours/entity-behaviour.ts`)

This file defines the base class for all components that dictate the behavior of a scene entity, providing lifecycle hooks and serialization capabilities.

## Look here to
- How do I implement a custom script that runs on an entity?
- Where do I set the rendering order for a specific behavior?
- What methods must I override to handle saving and loading entity behavior state?
- How can I access the parent entity's position and scale from within a behavior?

## Not here
- The specific logic for rendering gizmos is handled by the `draw()` method, which should be implemented by subclasses.
- The core entity structure and its attachment points are defined in [entities/entity.ts](/entities/entity.md).
- The mechanism for saving/loading the overall scene state is managed by the serialization contract in [core/json-serializable.ts](/core/json-serializable.md).

## How it works
### Instantiating the Base Behaviour
1. Call `EntityBehaviour.instanciate(args)` to create a new instance.
2. The constructor executes, generating a unique `_uuid` and setting up serialization ignore keys.
3. The instance is ready to be attached to a `SceneEntity`.

### Lifecycle Execution
1. When attached, the behavior is initialized by calling `initialize()`, which sets `_initialized` to true.
2. On every frame, if `active` is true, the `update(elapsed)` method is called.
3. If the engine is in editor mode, `updateEditor(elapsed)` is called alongside `update()`.
4. When the entity is removed, `destroy()` is called to clean up resources.

### Serialization Flow
1. To save state, call `toJsonObject()`, which merges the base serialization with the current `active` status and `uuid`.
2. To load state, call `fromJson(jsonObject)`, which updates `active` and `_uuid` from the provided data.

## Changing it
### Implementing a Custom Behavior Script
1. Extend `EntityBehaviour` to create the new behavior class.
2. Override `initialize()` to set up initial state specific to the new behavior.
3. Override `update(elapsed)` to define the per-frame logic for the new behavior.
4. Override `toJsonObject()` and `fromJson()` if the behavior requires custom state persistence beyond the base properties.

### Changing Rendering Order
1. Set the `renderLayer` property on the instance to a value from `RenderLayer`.
2. Ensure the value used is one defined in the `RenderLayer` enum.

## Contracts & pitfalls
- The `parent` property must be set by the system before `initialize()` is called, as it is used by the `transform` getter.
- Subclasses must override `clone()` if deep cloning of the behavior state is required for scene duplication.
- The `_serializationIgnoreKeys` list must be updated if any internal state variables are added that should not be saved/loaded.
- The `active` flag controls execution; if set to false, `update` methods will not run.

## Configuration
No configuration.
