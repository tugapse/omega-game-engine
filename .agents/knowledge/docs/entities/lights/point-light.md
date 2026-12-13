# PointLight (`src/entities/lights/point-light.ts`)

This file defines the `PointLight` class, which represents a light source that emits light uniformly in all directions from a single point in the scene.

## Look here to
- How to instantiate a `PointLight` with a specific name or transform.
- Where the default color and attenuation properties for a new `PointLight` are set.
- How to ensure the `PointLight` correctly serializes and deserializes to/from JSON data.
- What the default `range` value is for a `PointLight`.

## Not here
- The base definition of a generic `Light` entity ([./light.md](/src/entities/lights/light.md)).
- The definition of `LightAttenuation` properties ([./light-attenuation.md](/src/entities/lights/light-attenuation.md)).
- The definition of `Color` or `Transform` structures ([../../core.md](/src/core/core.md)).

## How it works
### Instantiating a PointLight
1. Call `PointLight.instanciate(name, transform)` to create a new instance.
2. The constructor initializes the base `Light` properties and sets `entityType` to `EntityType.LIGHT_POINT`.
3. It sets the default `color` to an incandescent light bulb approximation (1.0, 0.85, 0.57, 1.0).
4. It initializes `attenuation` using `new LightAttenuation()`.

### Serialization/Deserialization
1. To serialize, call `pointLightInstance.toJsonObject()`, which calls `serializeAutomatically()` on the base class.
2. To deserialize, call `pointLightInstance.fromJson(jsonObject)`, which calls `super.fromJson(jsonObject)` followed by `deserializeAutomatically(jsonObject)`.

## Changing it
### Modifying the default light color
1. Change the hardcoded `new Color(1.0, 0.85, 0.57, 1.0)` within the `PointLight` constructor.

### Changing the default range
1. Modify the `public range = 25;` property declaration.

## Contracts & pitfalls
- The `entityType` must be explicitly set to `EntityType.LIGHT_POINT` upon construction.
- The `attenuation` property must be initialized via `new LightAttenuation()` in the constructor.
- `toJsonObject` relies on `serializeAutomatically()` from the base class to handle serialization.

## Configuration
No configuration.
