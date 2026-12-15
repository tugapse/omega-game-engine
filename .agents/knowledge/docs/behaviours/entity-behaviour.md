# EntityBehaviour (`src/behaviours/entity-behaviour.ts`)

This file defines the base class for all components that dictate the behavior of a scene entity, providing lifecycle hooks and serialization capabilities.

## Look here to
- How do I implement a custom behavior script for an entity?
- Where is the base structure for entity behavior components defined?
- How should I handle the lifecycle (initialize, update, destroy) of a behavior?
- What properties must I manage when serializing/deserializing a behavior?

## Not here
- The specific implementation of entity logic: this is the base class; custom logic resides in subclasses.
- The definition of the entity itself: refer to [entities/entity.md](/entities/entity.md).
- The structure of the data being saved: refer to [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md).
- The rendering order logic: this class sets `renderLayer`, but rendering is handled elsewhere.

## How it works
### Instantiating a Behaviour
1. Call `EntityBehaviour.instanciate(args?)` to create a new instance.
2. The constructor runs, assigning a unique `_uuid` and registering internal keys for serialization exclusion.

### Lifecycle Execution
1. When attached, the behavior is initialized via `initialize()`, setting `_initialized` to true.
2. On each frame, if `active` is true, the `update(elapsed)` method is called.
3. If the engine is in editor mode, `updateEditor(elapsed)` is called alongside `update`.
4. When removed, `destroy()` is called to clean up resources.

### Serialization Flow
1. To save state, `toJsonObject()` is called, which merges the base serialization with `active` status and the behavior's `uuid`.
2. To load state, `fromJson(jsonObject)` is called, which updates `active` status and `_uuid` from the provided data.

## Changing it
### Implementing a New Custom Behavior
1. Extend `EntityBehaviour` to create the new behavior class.
2. Override `initialize()` to set up initial state specific to the new behavior.
3. Override `update(elapsed)` to implement the per-frame logic.
4. Override `toJsonObject()` and `fromJson()` if the new behavior requires custom state serialization beyond the base fields.

### Modifying Serialization Behavior
1. Override `toJsonObject()` to include or modify specific state fields.
2. Override `fromJson(jsonObject)` to correctly parse and set those custom fields upon loading.

## Contracts & pitfalls
- The `parent` property must be set externally by the system attaching the behavior to a `SceneEntity`.
- `_initialized` is a protected flag; relying on its state without calling `initialize()` is unsafe.
- Subclasses must override `clone()` if deep cloning of the behavior state is required; the base implementation returns `null`.
- The `transform` getter relies on `this.parent` existing; accessing it before attachment may result in `undefined` access.

## Configuration
No configuration.
