# DirectionalLight (`src/entities/lights/directional-light.ts`)

This file defines the `DirectionalLight` class, which models a light source simulating distant illumination, inheriting from the base `Light` class.

## Look here to
- How to change the default color or shadow casting behavior for a `DirectionalLight`?
- Where is the light direction calculated from the `Transform`?
- How to instantiate a `DirectionalLight` with a specific `Transform`?
- What is the specific `EntityType` assigned to a `DirectionalLight`?

## Not here
- The base implementation of `Light` or `Color` objects ([./core.md]).
- The definition of `EntityType` ([./enums.md]).

## How it works
### Instantiating a DirectionalLight
1. Call `DirectionalLight.instanciate(name, transform)` to create a new instance.
2. If no name is provided, it defaults to 'Directional Light'.
3. The constructor initializes the base `Light` with the provided name, sets `entityType` to `EntityType.LIGHT_DIRECTIONAL`, sets the color to a default value (`new Color(1.0, 0.98, 0.95, 0.7)`), and sets `castShadows` to `true`.

### Calculating Light Direction
1. Access the `direction` getter on the instance.
2. The getter checks the `invertLightDirection` flag.
3. If `invertLightDirection` is true, it uses `this.transform.back` to calculate the direction.
4. Otherwise, it uses `this.transform.forward`.
5. The resulting vector is normalized using `vec3.normalize`.

## Changing it
### Modifying Default Light Properties
1. Modify the `color` assignment within the `DirectionalLight` constructor.
2. Modify the `castShadows` assignment within the `DirectionalLight` constructor.

### Changing Direction Calculation Logic
1. Modify the logic inside the `direction` getter to change which transform component (`this.transform.back` or `this.transform.forward`) is used, or change the normalization method.

## Contracts & pitfalls
- The `direction` getter relies on the `Transform` object having functional `forward` and `back` properties derived from its rotation.
- The default color is fixed upon instantiation unless overridden in the constructor.
- The `entityType` is hardcoded to `EntityType.LIGHT_DIRECTIONAL` in the constructor and overridden in the class definition.

## Configuration
No configuration.
