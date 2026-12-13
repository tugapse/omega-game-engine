# SpotLight (`src/entities/lights/spot-light.ts`)

This file defines the `SpotLight` class, which extends `Light` to represent a light source that emits light in a defined cone shape.

## Look here to
- How do I modify the default cone angles for a `SpotLight`?
- Where is the `range` property used for culling or shadow distance?
- How should I instantiate a `SpotLight` using a specific `Transform`?
- What is the default color used when creating a new `SpotLight`?
- How does the `SpotLight` serialize itself to JSON?

## Not here
- The base implementation of light properties and serialization is in `Light` ([./light.md]).
- The specific attenuation logic is handled by `LightAttenuation` ([./light-attenuation.md]).
- The definition of the cone shape is managed by `LightConeAngles` ([./light-cone.md]).

## How it works
### Instantiating a SpotLight
1. Call `SpotLight.instanciate(name, transform)` to create a new instance.
2. The constructor sets `entityType` to `EntityType.LIGHT_SPOT` and initializes `color` to a default LED/Halogen value (1.0, 0.96, 0.89, 1.0).
3. The `range` is initialized to 25.

### Serialization/Deserialization
1. `toJsonObject()` calls `serializeAutomatically()` on the instance and returns the `JsonSerializedData`.
2. `fromJson(jsonObject)` calls `super.fromJson(jsonObject)` followed by `deserializeAutomatically(jsonObject)` to populate the instance from the data.

## Changing it
### Adjusting Default Light Color
1. Modify the `color` assignment within the `SpotLight` constructor.
2. Ensure the new color adheres to the `Color` structure expected by the base `Light` class.

### Changing Default Range
1. Modify the `range` property declaration in `SpotLight`.
2. Verify that any systems consuming `range` (e.g., rendering or culling logic) are aware of the change.

## Contracts & pitfalls
- The `toLightDirection` getter relies directly on `this.transform.forward` being correctly set on the parent `Transform` object.
- The default color is hardcoded to `new Color(1.0, 0.96, 0.89, 1.0)` in the constructor.
- The `range` is fixed at 25 unless explicitly overridden during instantiation or deserialization.

## Configuration
No configuration.
