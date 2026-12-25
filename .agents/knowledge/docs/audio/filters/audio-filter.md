# AudioFilter (`src/audio/filters/audio-filter.ts`)

This file defines the abstract base class `AudioFilter` and utility classes for managing and deserializing audio processing steps (filters) that modify sound signals.

## Look here to
- How do I implement a new audio filter that processes sound?
- Where is the logic for applying filter parameters smoothly over time?
- How should I load a list of filters from a saved JSON structure?
- What is the difference between `AudioFilter` and `UnknownAudioFilter`?

## Not here
- The definition of `AudioNode` or `BaseAudioContext` is elsewhere.
- The implementation details of serialization/deserialization are in `core/json-serializable.md`.
- The mechanism for creating instances from JSON is detailed in `core/object-instanciator.md`.

## How it works
### Building and Applying a Filter
1. An instance of a subclass of `AudioFilter` is created.
2. `build(ctx: BaseAudioContext)` is called to create the necessary `AudioFilterNodes` (input/output nodes) using the provided context.
3. `AudioFilters.apply(filter, nodes)` is called, which executes `filter.apply(nodes)`.
4. `filter.apply(nodes)` runs, which may call `glide` to smoothly transition parameters on the nodes.
5. The resulting `nodes` are added to the global `applied` WeakSet.

### Deserializing a Filter
1. `AudioFilters.fromJson(json)` checks `ObjectInstanciator.getDependency` using `json['className']`.
2. If known, `ObjectInstanciator.instanciateObjectFromJsonData` creates the filter instance.
3. `filter.fromJson(json)` is called to populate the instance state from the JSON data.
4. If the class is unknown, `UnknownAudioFilter` is instantiated, which defaults to a gain node.

## Changing it
### Implementing a Custom Audio Filter
1. Extend `AudioFilter` and set `_className` to the desired name.
2. Implement `build(ctx: BaseAudioContext)` to return an `AudioFilterNodes` object containing the necessary `AudioNode`s.
3. Implement `apply(nodes: AudioFilterNodes)` to manipulate the nodes based on the filter's state.
4. Register the new class using `ObjectInstanciator.addDependency` with type `ClassType.AudioFilter`.

### Modifying Parameter Gliding Behavior
1. Modify the `glide` protected method within `AudioFilter` to change how `SmoothParam.glide` is called, potentially altering the time reference or the check against `applied.has(nodes)`.

## Contracts & pitfalls
- Subclasses must implement `build` and `apply` correctly; `build` must return `AudioFilterNodes`.
- `AudioFilter` instances must be registered with `ObjectInstanciator.addDependency` for scene loading to work.
- The `applied` WeakSet tracks nodes that have had `apply` run; subsequent changes to these nodes will trigger gliding via `glide`.
- `UnknownAudioFilter` acts as a fallback for missing classes, defaulting to a gain node and ignoring `apply` logic.

## Configuration
No configuration.
