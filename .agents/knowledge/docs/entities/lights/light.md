# Light (`src/entities/lights/light.ts`)

This file defines the `Light` class, which serves as the base representation for all light entities within the scene, encapsulating properties like color, shadow casting, and bias settings.

## Look here to
- How to modify the default color or shadow properties of a `Light` entity.
- Where to find the static factory method for creating a `Light` instance.
- What properties control shadow acne and shadow strength for a light.
- How to ensure a new light entity correctly inherits from `SceneEntity`.

## Not here
- The definition of `SceneEntity` itself, which is inherited from ([entities/lights/light.ts](/entities/lights/light.md)).
- The specific implementation details of `Color` or `Transform` objects ([core/color.ts](/core/color.md), [core/transform.ts](/core/transform.md)).
- The enumeration definitions for `EntityType` ([enums/entity-type.enum.ts](/enums/entity-type.enum.md)).

## How it works
### Instantiating a Light
1. Call `Light.instanciate(name, transform)` to create a new instance.
2. The constructor (`constructor(name)`) is called, which initializes `color` to a default value (`new Color(0.2, 0.2, 0.2, 1)`).
3. The `entityType` is explicitly set to `EntityType.LIGHT_AMBIENT`.

## Changing it
### Changing the default ambient light color
1. Modify the initialization within the `constructor(name)` method to change the default `Color` passed to `new Color()`.
2. Ensure the change is reflected if `Light.instanciate` is used, as it relies on the constructor.

### Adjusting shadow behavior defaults
1. Modify the initial values of `castShadows`, `shadowDepthBias`, `shadowNormalBias`, or `shadowStrength` directly on the `Light` class definition.

## Contracts & pitfalls
- The `entityType` is hardcoded to `EntityType.LIGHT_AMBIENT` in the constructor and overridden property, meaning this class is specific to ambient light representation.
- `shadowDepthBias` and `shadowNormalBias` are defined in shadow-map texels, and incorrect values can lead to visual artifacts (peter panning or detached shadows).
- The static method `instanciate` defaults to a name of "Light" if no name is provided.

## Configuration
No configuration.
