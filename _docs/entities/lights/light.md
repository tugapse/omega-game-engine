## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Light** | [src/entities/lights/light.ts](/src/entities/lights/light.ts) |

This component defines the `Light` class, which serves as the base implementation for various light sources within the rendering engine. Its primary responsibility is to encapsulate all properties and behaviors associated with a light entity, such as its color, intensity, and shadow casting parameters. It extends `SceneEntity` to inherit fundamental scene object capabilities.

Architecturally, `Light` functions as a core data model entity within the engine's scene graph. It interacts with fundamental engine components like [Color](/core/color.md) and [Transform](/core/transform.md) to define its visual properties and spatial location. It is instantiated via the static method `instanciate` for controlled object creation.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `Light` | Class | The base class for all light types in the engine. Extends `SceneEntity`. |
| `Light.instanciate` | Static Method | Creates a new `Light` instance, optionally accepting a name and a `Transform`. |
| `color` | Property | The color and intensity of the light, typed as [Color](/core/color.md). |
| `castShadows` | Property | Boolean flag determining if the light casts shadows. |
| `shadowDepthBias` | Property | Bias applied to shadow lookups to mitigate shadow acne. |
| `shadowNormalBias` | Property | Offset applied along the surface normal for shadow mapping. |
| `shadowStrength` | Property | Controls the darkness of the light's shadow effect. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor initializes the light with a default color and sets the `entityType` to `EntityType.LIGHT_AMBIENT`. The static `instanciate` method provides a factory pattern wrapper around the primary constructor.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** [Color](/core/color.md), [Transform](/core/transform.md), [EntityType](/enums/entity-type.enum.md), [SceneEntity](/entities/entity.md).