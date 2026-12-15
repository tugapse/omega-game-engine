# SceneFog (`src/core/scene-fog.ts`)

This file defines the `SceneFog` class, which encapsulates all properties controlling atmospheric density and fog effects within a scene, including the falloff type and color.

## Look here to
- How do I change the default fog falloff type from `LINEAR`?
- Where is the configuration for `distance` and `density` stored for scene fog?
- How can I implement custom serialization/deserialization logic for `SceneFog`?
- What are the valid options for `fogType`?

## Not here
- The specific implementation details of `Color` objects are in [./color.md](/src/core/color.md).
- The logic for automatic serialization/deserialization is handled by `JsonSerializable` ([./json-serializable.md](/src/core/json-serializable.md)).
- The specific color palette used for defaults is defined in [./colors.md](/src/core/colors.md).

## How it works
### Instantiating SceneFog
1. An instance of `SceneFog` is created, optionally providing a `name`.
2. The constructor calls `super('SceneFog')` to initialize the base `JsonSerializable` properties.
3. The object is initialized with default values for `enabled` (true), `fogType` (FogType.LINEAR), `distance` (0.01), `density` (0.001), `heightFalloff` (0.0), `baseHeight` (0.0), and `color` (Colors.grey).

### Serializing SceneFog State
1. The `toJsonObject` method is called.
2. It delegates the serialization process by calling `this.serializeAutomatically()`, returning a `JsonSerializedData` object.

### Deserializing SceneFog State
1. The `fromJson` method is called with a `JsonSerializedData` object.
2. It first calls `super.fromJson(jsonObject)` to handle base deserialization.
3. It then calls `this.deserializeAutomatically(jsonObject)` to populate the specific `SceneFog` properties.

## Changing it
### Adjusting Fog Falloff Behavior
1. Modify the `fogType` property within `SceneFog` to use a different value from `FogType` enum (e.g., `FogType.EXPONENTIAL`).
2. If a new falloff type is required, update the `FogType` enum in `src/core/scene-fog.ts`.

### Modifying Height Fog Calculation
1. Change the `heightFalloff` property to alter how height influences density.
2. Adjust the `baseHeight` property if the reference point for height calculations needs shifting.

## Contracts & pitfalls
- The `SceneFog` object relies on `JsonSerializable` for state persistence; ensure all custom properties are handled by `serializeAutomatically`/`deserializeAutomatically`.
- The `fogType` must be one of the defined values in `FogType` enum for correct rendering interpretation.
- The default `color` is `Colors.grey`; overriding this requires providing a valid `Color` instance during initialization or deserialization.

## Configuration
No configuration.
