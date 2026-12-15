# SpotLight (`src/entities/lights/spot-light.ts`)

This file defines the `SpotLight` class, which represents a light source that emits light in a defined cone shape, inheriting from the base `Light` class.

## Look here to
- How to configure the cone shape and attenuation for a spotlight?
- Where is the `range` property used for culling or shadow distance?
- How to create a new `SpotLight` instance programmatically?
- What is the default color used when creating a `SpotLight`?

## Not here
- The base implementation of light properties: defined in [./light.md](/src/entities/lights/light.md).
- The structure of the serialized data: defined in [../../interfaces.md](/src/entities/interfaces.md).
- The definition of `LightConeAngles` or `LightAttenuation`: defined in [./light-cone.md](/src/entities/lights/light-cone.md) and [./light-attenuation.md](/src/entities/lights/light-attenuation.md).

## How it works
### Instantiating a SpotLight
1. Call `SpotLight.instanciate(name, transform)` to create a new instance, which calls the constructor.
2. The constructor sets `entityType` to `EntityType.LIGHT_SPOT` and initializes `color` to a default LED/Halogen value (1.0, 0.96, 0.89, 1.0).
### Serialization/Deserialization
1. To serialize, call `toJsonObject()`, which uses `serializeAutomatically()` on the instance.
2. To deserialize, call `fromJson(jsonObject)`, which first calls `super.fromJson()` and then `deserializeAutomatically(jsonObject)`.

## Changing it
### Adjusting default light color
1. Modify the `color` assignment within the `constructor` method.
2. Ensure the new color adheres to the `Color` structure defined in `../../core.ts`.
### Changing the default range
1. Modify the `range` property declaration in `SpotLight`.
2. Verify that any system consuming this property (e.g., rendering pipeline) respects the new value.

## Contracts & pitfalls
- The `toLightDirection` getter relies on `this.transform.forward` being correctly set by the parent `Light` class.
- The default color is hardcoded to an LED/Halogen value (1.0, 0.96, 0.89, 1.0) in the constructor.
- `range` acts as both the shadow's far plane and the culling cut-off.

## Configuration
No configuration.
