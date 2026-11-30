## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **DirectionalLight** | [src/entities/lights/directional-light.ts](/src/entities/lights/directional-light.ts) |

This component defines the `DirectionalLight` class, which models a light source that simulates distant illumination, such as sunlight. Its primary responsibility is to encapsulate the directional properties of a light, allowing it to be used within the rendering pipeline to affect scene lighting uniformly across large areas.

It functions as a specialized entity within the application's scene graph or entity system. By extending the base [Light](/src/entities/lights/light.md), it provides specific implementations for light behavior, such as setting its `entityType` to `EntityType.LIGHT_DIRECTIONAL` and managing its direction vector derived from its associated `Transform`.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `DirectionalLight` | Class | Represents a directional light source. Inherits from [Light](/src/entities/lights/light.md). |
| `DirectionalLight.className` | Static Property | Returns the string identifier 'DirectionalLight' for type identification. |
| `DirectionalLight.entityType` | Property | Overrides the entity type to `EntityType.LIGHT_DIRECTIONAL`. |
| `DirectionalLight.direction` | Getter | Calculates and returns the normalized direction vector of the light, potentially inverted based on `invertLightDirection`. |
| `DirectionalLight.invertLightDirection` | Property | A boolean flag that, when true, inverts the light's direction when calculating the `direction` getter. |
| `DirectionalLight.constructor(name: string)` | Constructor | Creates a new `DirectionalLight` instance, setting default color and enabling shadow casting. |
| `DirectionalLight.instanciate(name?: string, transform?: Transform)` | Static Method | Factory method to create a new `DirectionalLight` instance, optionally accepting a name and a `Transform`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class inherits from `Light` and overrides properties to define its specific nature as a directional light. The `direction` getter computes the light's direction by taking either the `transform.back` or `transform.forward` vector, depending on the `invertLightDirection` flag, and then normalizing the result using `vec3.normalize`. The constructor initializes default color and sets `castShadows` to true.
- **Side Effects:** None. The class manipulates internal state and calculates vectors based on provided `Transform` objects.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `gl-matrix`
- **Internal:** [../../core/Color](/src/core/Color.ts), [../../core/Transform](/src/core/Transform.ts), [../../enums/EntityType](/src/enums/EntityType.ts), [./light](/src/entities/lights/light.ts)