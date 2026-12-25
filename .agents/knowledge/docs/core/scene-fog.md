# SceneFog (`src/core/scene-fog.ts`)

This file defines the `SceneFog` class, which encapsulates all properties and logic related to controlling atmospheric fog effects within a scene, including falloff type and density.

## Look here to
- How do I change the default fog falloff type from LINEAR?
- Where is the `distance` property used to control fog onset?
- How can I modify the fog color or force it to use the sky color?
- What properties must be set when deserializing a `SceneFog` object from JSON?

## Not here
- The definition of `Color` is located in [./color.md](/src/core/color.md).
- The definition of `Colors` constants is located in [./colors.md](/src/core/colors.md).
- The serialization mechanism is handled by the base class `JsonSerializable` ([./json-serializable.md](/src/core/json-serializable.md)).

## How it works
### Instantiating SceneFog
1. An instance of `SceneFog` is created, optionally providing a `name`.
2. The constructor calls `super('SceneFog')` to initialize the base `JsonSerializable` state.

### Serializing SceneFog State
1. Calling `toJSONObject()` invokes `this.serializeAutomatically()` inherited from `JsonSerializable`.
2. This returns a `JsonSerializedData` object containing the current state of `enabled`, `fogType`, `distance`, `density`, `heightFalloff`, `baseHeight`, `color`, `colorFromSky`, and `name`.

### Deserializing SceneFog State
1. Calling `fromJson(jsonObject)` first calls `super.fromJson(jsonObject)` to handle base class deserialization.
2. It then calls `this.deserializeAutomatically(jsonObject)` to populate the specific `SceneFog` properties from the input `JsonSerializedData`.

## Changing it
### Changing the default fog falloff
1. Modify the default value for `fogType` in the `SceneFog` class definition (currently `FogType.LINEAR`).
2. If the change affects serialization/deserialization, ensure the corresponding JSON structure is updated or that the base `JsonSerializable` handles the new default correctly.

### Adjusting height-based fog calculation
1. Modify the `heightFalloff` or `baseHeight` properties on the `SceneFog` instance.
2. Ensure that any rendering logic consuming this object correctly interprets the `heightFalloff` value (0.0 disables it).

## Contracts & pitfalls
- The `fogType` must be one of the values defined in `FogType` (LINEAR, EXPONENTIAL, EXPONEMTIAL_SQUARED).
- `colorFromSky` dictates whether the `color` property is used or if the scene's sky color overrides it.
- The `fromJson` method relies on `deserializeAutomatically` to correctly map all properties from the input `JsonSerializedData`.

## Configuration
No configuration.
