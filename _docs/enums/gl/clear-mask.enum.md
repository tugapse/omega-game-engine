## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| ClearMask | [enums/gl/clear-mask.enum.ts](/enums/gl/clear-mask.enum.ts) |

This component defines an enumeration, `ClearMask`, which encapsulates bit flags corresponding to different buffer clearing operations used in WebGL rendering contexts. Its primary responsibility is to provide strongly typed constants that allow developers to specify exactly which rendering buffers—color, depth, or stencil—should be cleared during a rendering pass.

This enum serves as a low-level utility within the graphics pipeline, specifically related to initialization or frame setup before drawing begins. It is consumed by rendering logic that interacts with the WebGL context, such as functions found in a hypothetical [RendererService](/services/renderer-service.md) to ensure the rendering state is clean for the next frame.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `ClearMask` | Enum | Defines bitmasks for clearing various WebGL buffers (Color, Depth, Stencil). |

## 3. Implementation Details & Side Effects
- **Core Logic:** The enum members are assigned values derived directly from constants provided by `WebGL2RenderingContext`. These values are bitwise combinations (`|`) or single constants, representing flags for buffer clearing operations.
- **Side Effects:** None.
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `WebGL2RenderingContext` (Assumed global context object).
- **Internal:** None.