# PointLight (`src/entities/lights/point-light.ts`)

This file defines the `PointLight` class, which represents a light source that emits light uniformly in all directions from a single point in the scene.

## Look here to
- How to instantiate a `PointLight` with a specific name or transform.
- What properties define the light's range and attenuation.
- How to ensure the `PointLight` object correctly serializes to JSON.
- Where the `EntityType.LIGHT_POINT` is explicitly set for this entity.

## Not here
- The definition of `Light` or its base functionality ([./light.md](/src/entities/lights/light.md)).
- The structure of `LightAttenuation` ([./light-attenuation.md](/src/entities/lights/light-attenuation.md)).
- The definition of `Color` or `Transform` ([../../core.md](/src/core.md)).

## How it works
### Instantiating a PointLight
1. Call `PointLight.instanciate(name, transform)` to create a new instance.
2. If no name is provided, it defaults to 'Light'.
3. The constructor initializes the base `Light` properties and sets `entityType` to `EntityType.LIGHT_POINT`.
4. It sets a default color (incandescent light bulb approximation) and initializes `attenuation` using `new LightAttenuation()`.

### Serialization/Deserialization
1. To serialize, call `pointLightInstance.toJsonObject()`, which uses `this.serializeAutomatically()` to generate `JsonSerializedData`.
2. To deserialize, call `pointLightInstance.fromJson(jsonObject)`, which first calls `super.fromJson(jsonObject)` and then `this.deserializeAutomatically(jsonObject)`.

## Changing it
### Adjusting Default Light Color
1. Modify the hardcoded `new Color(1.0, 0.85, 0.57, 1.0)` within the `constructor`.
2. Ensure any consuming systems that rely on the default color are updated if the change affects expected visual output.

### Changing the Default Range
1. Modify the `range` property initialization: `public range = 25;`.
2. Verify that any rendering or culling logic relying on this default value correctly handles the new range.

## Contracts & pitfalls
- The `entityType` must remain `EntityType.LIGHT_POINT` for correct entity identification.
- The `attenuation` property must be initialized via `new LightAttenuation()` in the constructor.
- The `range` property acts as both the shadow's far plane and the culling cut-off; changes here affect rendering visibility.

## Configuration
No configuration.
