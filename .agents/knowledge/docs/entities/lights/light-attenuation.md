# LightAttenuation (`entities/lights/light-attenuation.ts`)

This file defines the `LightAttenuation` class, which encapsulates the coefficients used to calculate how light intensity decreases based on distance.

## Look here to
- modify the default constant, linear, or quadratic attenuation values
- implement custom serialization/deserialization logic for `LightAttenuation`
- understand the structure of light attenuation parameters for a light source
- change the base class used for serialization (`JsonSerializable`)

## Not here
- The core logic for calculating light intensity falloff (this class only holds the coefficients)
- Definitions for `JsonSerializable` or `JsonSerializedData` (these are imported from `../../core` and `../../interfaces`)

## How it works
### Instantiation
1. An instance of `LightAttenuation` is created via `new LightAttenuation()`, which calls the parent constructor `super('LightAttenuation')`.

### Serialization
1. To serialize, `toJsonObject()` is called, which delegates the process to `this.serializeAutomatically()`.
2. To deserialize, `fromJson(jsonObject)` is called, which first calls `super.fromJson(jsonObject)` and then delegates the data population to `this.deserializeAutomatically(jsonObject)`.

## Changing it
### Adjusting Default Attenuation Coefficients
1. Modify the `public constant`, `public linear`, or `public quadratic` properties in the class body to set new default values.
2. No other files need modification as these are instance defaults.

## Contracts & pitfalls
- The class relies on `JsonSerializable` and `JsonSerializedData` being correctly implemented by the parent classes for serialization to function.
- The default values for `linear` (0.01) and `quadratic` (0.001) are set to specific non-zero values, which implies a specific falloff behavior unless overridden.

## Configuration
No configuration.
