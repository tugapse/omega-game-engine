## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **ClassType** | [enums/class-type.enum.ts](/enums/class-type.enum.ts) |

This component defines a strongly typed enumeration, `ClassType`, which serves as a centralized registry for various fundamental types within the engine's data model. Its primary responsibility is to provide a set of immutable, named constants representing distinct object classifications used throughout the application logic.

This enum acts as a core data typing mechanism, ensuring type safety when referencing specific object roles such as [Entity](/enums/class-type.enum.ts), [Material](/enums/class-type.enum.ts), or [Scene](/enums/class-type.enum.ts). It is foundational to the engine's object identification system, fitting squarely into the core data model layer.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ClassType` | Enum | Defines named constants for various engine object types, mapping names to string identifiers. |

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** None