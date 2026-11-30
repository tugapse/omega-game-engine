## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **RenderLayer** | [enums/render-layer.enum.ts](/enums/render-layer.enum.ts) |

This component defines a set of discrete, ordered constants representing different rendering stages within a graphical pipeline. It establishes a standardized, enumerated sequence that dictates the drawing order of various scene elements, ensuring correct visual layering.

It functions as a core enumeration type, primarily serving as a data model constant used throughout the rendering system. It allows other systems, such as the rendering manager or scene graph traversals, to precisely categorize and process elements based on their required depth in the final rendered output, interacting with concepts like [OPAQUE](/path/to/opaque.md) or [TRANSPARENT](/path/to/transparent.md) if those were defined elsewhere.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RenderLayer` | Enum | Defines fixed integer values for rendering stages: `PRE_SCENE` (1), `OPAQUE` (2), `TRANSPARENT` (3), `POST_SCENE` (4), and `SKYBOX` (5). |

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** None