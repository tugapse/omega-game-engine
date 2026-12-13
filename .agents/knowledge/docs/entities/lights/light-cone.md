# LightConeAngles (`entities/lights/light-cone.ts`)

This file defines the structure and serialization logic for `LightConeAngles`, which holds the inner and outer cone angles for a spotlight.

## Look here to
- How do I change the default inner or outer cone angle for a spotlight?
- Where is the serialization logic for `LightConeAngles` defined?
- What are the default values for the spotlight cone angles?

## Not here
- The definition of `JsonSerializable` or `JsonSerializedData` ([../core.md](/src/core/core.md) and [../interfaces.md](/src/interfaces/interfaces.md)).

## How it works
### Instantiating LightConeAngles
1. An instance of `LightConeAngles` is created, which initializes `inner` to 20.0 and `outer` to 30.0.
2. The `toJsonObject` method calls `serializeAutomatically()` to convert the object into `JsonSerializedData`.
3. The `fromJson` method calls `super.fromJson(jsonObject)` followed by `deserializeAutomatically(jsonObject)` to populate the object from `JsonSerializedData`.

## Changing it
### Adjusting default cone angles
1. Modify the `inner` property assignment in the `LightConeAngles` class definition.
2. Modify the `outer` property assignment in the `LightConeAngles` class definition.

## Contracts & pitfalls
- The `inner` and `outer` properties are expected to be numbers representing angles in degrees.
- The class relies on `JsonSerializable` and `JsonSerializedData` for correct serialization/deserialization behavior.

## Configuration
No configuration.
