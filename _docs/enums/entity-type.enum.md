## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **EntityType** | [enums/entity-type.enum.ts](/enums/entity-type.enum.ts) |

This component defines a strongly-typed enumeration, `EntityType`, which serves as a canonical registry for classifying all distinct types of entities within the engine's runtime environment. Its primary responsibility is to provide a fixed, predictable set of identifiers used throughout the system for serialization, deserialization, and runtime identification of objects.

This enumeration functions as a core data model component, central to the engine's entity management system. It dictates the fundamental nature of objects, such as distinguishing between a static geometry element, a directional light source, or the primary camera view. Its values are referenced by other systems, such as the [Scene](/enums/entity-type.enum.ts) manager, to correctly interpret and process entity data.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `EntityType` | Enum | Defines discrete, named constants representing various entity types within the engine. |

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** None