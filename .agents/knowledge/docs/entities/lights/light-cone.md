# LightConeAngles (`entities/lights/light-cone.ts`)

This file defines the `LightConeAngles` class, which encapsulates and manages the inner and outer beam angles used to simulate a light cone for lighting entities.

## Look here to
- How do I change the default inner or outer beam angles for a light source?
- Where is the structure for serializing light cone angle data to JSON?
- What are the default values for `inner` and `outer` angles?

## Not here
- Logic for applying these angles to a rendering engine: This class only holds the configuration.
- Definitions for `JsonSerializable` or `JsonSerializedData`: These are imported from core/interfaces.

## How it works
### Instantiation
1. An instance of `LightConeAngles` is created via `new LightConeAngles()`.
2. The constructor calls `super('LightConeAngles')` to initialize the base `JsonSerializable` structure.

### Serialization
1. Calling `toJsonObject()` invokes `this.serializeAutomatically()` to convert the current instance state (including `inner` and `outer`) into a `JsonSerializedData` object.

### Deserialization
1. Calling `fromJson(jsonObject)` first calls `super.fromJson(jsonObject)` and then uses `this.deserializeAutomatically(jsonObject)` to populate the instance properties from the provided JSON data.

## Changing it
### Adjusting Default Beam Angles
1. Modify the initial values of `public inner` or `public outer` within the `LightConeAngles` class definition.
2. If these changes affect persistence, ensure any consuming code that relies on the default values is updated or that the serialization/deserialization path is tested.

## Contracts & pitfalls
- The default values are `inner: 20.0` and `outer: 30.0`. Any change to these defaults must be intentional.
- The class relies on `JsonSerializable` and `JsonSerializedData` from sibling modules for its serialization/deserialization contract.
- The `fromJson` method relies on `deserializeAutomatically` to correctly map incoming JSON fields to `inner` and `outer`.

## Configuration
No configuration.
