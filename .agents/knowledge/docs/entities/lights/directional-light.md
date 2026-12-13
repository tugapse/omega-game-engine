# DirectionalLight (`src/entities/lights/directional-light.ts`)

This file defines the `DirectionalLight` class, which models a light source originating from a distant point, like the sun, inheriting from the base `Light` class.

## Look here to
- How to change the default color or shadow casting behavior for a `DirectionalLight`?
- Where is the light direction calculated from the `Transform`?
- How to instantiate a `DirectionalLight` with a specific name or transform?
- What controls the inversion of the light's direction?

## Not here
- The base implementation of light properties: defined in [./light.md](/src/entities/lights/light.md).
- The definition of `Color` or `Transform` objects: defined in [../../core.md](/src/core.md).
- The enumeration of light types: defined in [../../enums.md](/src/enums.md).

## How it works
### Instantiating a DirectionalLight
1. Call `DirectionalLight.instanciate(name, transform)` to create an instance.
2. The constructor sets `entityType` to `EntityType.LIGHT_DIRECTIONAL`.
3. It initializes `color` to a fixed value (`new Color(1.0, 0.98, 0.95, 0.7)`) and sets `castShadows` to `true`.

### Calculating Light Direction
1. Access the `direction` getter.
2. Check the `invertLightDirection` flag.
3. If `invertLightDirection` is true, use `this.transform.back` to calculate the direction.
4. Otherwise, use `this.transform.forward`.
5. The result is normalized using `vec3.normalize`.

## Changing it
### Modifying Default Light Appearance
1. Change the hardcoded `color` initialization within the `constructor`.
2. Change the hardcoded `castShadows` initialization within the `constructor`.

### Changing Direction Calculation Logic
1. Modify the logic inside the `direction` getter, specifically how `this.transform.back` or `this.transform.forward` is used, or how `vec3.normalize` is applied.

## Contracts & pitfalls
- The `direction` getter relies on the `Transform` object having valid `forward` and `back` vectors.
- The default color is fixed to `new Color(1.0, 0.98, 0.95, 0.7)` unless overridden during construction.
- `castShadows` defaults to `true`.

## Configuration
No configuration.
