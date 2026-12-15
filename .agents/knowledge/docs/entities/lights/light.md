# Light (`src/entities/lights/light.ts`)

This file defines the `Light` class, which serves as the base entity for all light types within the engine, primarily representing ambient light properties.

## Look here to
- How do I modify the default color and intensity for a new light instance?
- Where can I adjust the shadow casting properties like `shadowDepthBias` or `shadowStrength`?
- How do I instantiate a `Light` entity using the static factory method?
- What is the default `entityType` assigned to a `Light` instance?

## Not here
- The definition of `Color` used by the light: see [core/color.md](/core/color.md).
- The structure of the light's position and orientation: see [core/transform.md](/core/transform.md).
- The overall entity management system: see [engine.md](/engine.md).

## How it works
### Instantiating a Light
1. Call `Light.instanciate(name, transform)` to create a new instance.
2. If no name is provided, it defaults to 'Light'.
3. The constructor initializes `color` to a default value (0.2, 0.2, 0.2, 1) and sets `entityType` to `EntityType.LIGHT_AMBIENT`.

## Changing it
### Modifying Shadow Behavior
1. Change the `castShadows` boolean property on a `Light` instance to enable or disable shadow casting.
2. Adjust `shadowDepthBias` or `shadowNormalBias` to fine-tune shadow projection accuracy.
3. Update `shadowStrength` to control the darkness of the light's shadow effect.

## Contracts & pitfalls
- The `entityType` for this class is fixed to `EntityType.LIGHT_AMBIENT` via the override.
- `castShadows` defaults to `false` and ambient light ignores this property.
- `shadowDepthBias` and `shadowNormalBias` are defined in shadow-map texel units.

## Configuration
No configuration.
