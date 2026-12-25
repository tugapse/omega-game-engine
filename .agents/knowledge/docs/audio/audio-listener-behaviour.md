# AudioListenerBehaviour (`src/audio/audio-listener-behaviour.ts`)

This file implements the `AudioListenerBehaviour`, which defines how sound is perceived by an entity within a scene, managing volume, orientation, and audio filters.

## Look here to
- How do I change the default volume or orientation of the audio listener?
- Where is the logic to register and unregister this listener with the scene's audio system?
- How should I serialize or deserialize the `filters` array when saving/loading the entity?
- What is the difference between 'camera' and 'entity' orientation for sound direction?

## Not here
- The base behavior implementation details: found in [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The structure for data serialization: defined in [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.md).
- The definition of individual audio filters: found in ./filters.md (not in manifest).

## How it works
### Initialization and Cleanup
1. `initialize()`: Calls `SceneAudio.of(this.parent?.scene)?._addListener(this)` to register the listener with the scene's `SceneAudio` instance, then calls `super.initialize()`.
2. `destroy()`: Calls `SceneAudio.of(this.parent?.scene)?._removeListener(this)` to unregister the listener from the scene's `SceneAudio` instance.

### Serialization
1. `toJsonObject()`: Gathers base object data, calls `this.serializeAutomatically()`, and maps the internal `this.filters` array to JSON objects using `f.toJsonObject()`.
2. `fromJson(json)`: Calls `super.fromJson(json)`, deserializes the rest of the data using `this.deserializeAutomatically(rest)`, and reconstructs the filter array using `AudioFilters.listFromJson(filters)`.

## Changing it
### Adjusting Default Volume or Orientation
1. Modify the `volume` property initialization in `AudioListenerBehaviour`.
2. Modify the `orientation` property initialization in `AudioListenerBehaviour`.

### Modifying Filter Handling
1. To change how filters are loaded from JSON, modify the `AudioFilters.listFromJson` function (external dependency).
2. To change how filters are saved, modify the `f.toJsonObject()` method on the specific `AudioFilter` types.

## Contracts & pitfalls
- The listener relies on `this.parent?.scene` existing during `initialize()` to correctly access `SceneAudio`.
- The `filters` array must contain objects that are correctly convertible to and from `AudioFilter` instances via `AudioFilters.listFromJson`.
- The `getFilter` method relies on `instanceof` checks against concrete `AudioFilter` types.

## Configuration
No configuration.
