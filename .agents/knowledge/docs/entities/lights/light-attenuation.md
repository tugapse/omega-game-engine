# LightAttenuation (`entities/lights/light-attenuation.ts`)

This file defines the `LightAttenuation` class, which encapsulates the parameters controlling how light intensity decreases as distance increases.

## Look here to
- modify the default constant, linear, or quadratic attenuation values
- understand how `LightAttenuation` objects are serialized to and deserialized from JSON
- find the default falloff behavior for light intensity calculation

## Not here
- The definition of `JsonSerializable` or `JsonSerializedData` ([core](/ai/core.md), [interfaces](/ai/interfaces.md)).
- Logic for applying the attenuation values to a light source.

## How it works
### Instantiating LightAttenuation
1. A new `LightAttenuation` instance is created, calling the constructor which sets the type identifier to 'LightAttenuation'.
2. The instance initializes with default values: `constant` = 0.2, `linear` = 0.01, and `quadratic` = 0.001.

### Serializing to JSON
1. Calling `toJsonObject()` invokes `serializeAutomatically()` from the base class to produce a `JsonSerializedData` object containing the current state of the instance.

### Deserializing from JSON
1. Calling `fromJson(jsonObject)` first calls `super.fromJson(jsonObject)` to handle base class deserialization.
2. It then calls `deserializeAutomatically(jsonObject)` to populate the instance's properties (`constant`, `linear`, `quadratic`) from the provided JSON data.

## Changing it
### Adjusting Default Attenuation Curves
1. Modify the initial values of `public constant`, `public linear`, or `public quadratic` within the `LightAttenuation` class definition.
2. No other files need to change unless these defaults are consumed by a specific configuration loader.

## Contracts & pitfalls
- The `constant`, `linear`, and `quadratic` properties must be numeric types for correct serialization/deserialization.
- The default value for `linear` (0.01) implies a non-strict physical falloff unless explicitly set to 0.0.
- The default value for `quadratic` (0.001) implies a non-strict physical falloff unless explicitly set to 1.0.

## Configuration
No configuration.
