# SceneFog (`core/scene-fog.ts`)

This file defines the `SceneFog` class, which encapsulates parameters controlling atmospheric fog effects within a scene, including type, density, and color.

## Look here to
- How to change the default fog type from `FogType.LINEAR`?
- Where are the parameters for `distance` and `density` stored for scene fog?
- How to serialize or deserialize the `SceneFog` object to/from JSON?
- What are the default values for `heightFalloff` and `baseHeight`?

## Not here
- The definition of `JsonSerializedData` is in `../interfaces`.
- The `Color` type definition is in `./color`.
- The `Colors` static object is in `./colors`.

## How it works
### Instantiating SceneFog
1. A `SceneFog` instance is created, defaulting to the name 'Scene Fog' unless specified.
2. Default properties are initialized: `enabled` is true, `fogType` is `FogType.LINEAR`, `distance` is 0.01, `density` is 0.001, `heightFalloff` is 0.0, `baseHeight` is 0.0, and `color` is `Colors.grey`.

### Serialization
1. Calling `toJsonObject()` invokes `this.serializeAutomatically()` to convert the current state into a `JsonSerializedData` object.
2. Calling `fromJson(jsonObject)` first calls `super.fromJson(jsonObject)` and then `this.deserializeAutomatically(jsonObject)` to populate the instance from the provided data.

## Changing it
### Adjusting Fog Type
1. Modify the `fogType` property in `SceneFog` to use a different value from the `FogType` enum (`LINEAR`, `EXPONENTIAL`, or `EXPONEMTIAL_SQUARED`).
2. Ensure any consuming code correctly interprets the numeric value assigned to `fogType`.

### Modifying Default Fog Parameters
1. Change the initial values assigned to `distance`, `density`, `heightFalloff`, or `baseHeight` within the `SceneFog` class definition.
2. If changing defaults affects rendering, verify that the consuming rendering pipeline correctly reads these properties.

## Contracts & pitfalls
- The `fogType` property must be one of the values defined in `FogType` enum for consistent behavior.
- `heightFalloff` being `0.0` explicitly disables height fog functionality.
- The class relies on `JsonSerializable` methods (`serializeAutomatically`, `deserializeAutomatically`) for data persistence.

## Configuration
No configuration.
