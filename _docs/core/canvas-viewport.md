## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **CanvasViewport** | [src/core/canvas-viewport.ts](/src/core/canvas-viewport.ts) |

This component serves as a static registry for tracking the current dimensions of the rendering surface, encompassing the canvas or viewport. Its primary responsibility is to provide a consistent, globally accessible point of reference for the width and height used throughout the rendering pipeline.

It functions as a core utility within the engine's architecture, acting as a global state container for rendering metadata. Any subsystem requiring the current rendering dimensions, such as drawing logic or scaling calculations, accesses this information via the static properties of [CanvasViewport](/src/core/canvas-viewport.ts).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CanvasViewport.rendererWidth` | number | The current width of the renderer viewport. Updated upon canvas resizing. |
| `CanvasViewport.rendererHeight` | number | The current height of the renderer viewport. Updated upon canvas resizing. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class holds two static properties, `rendererWidth` and `rendererHeight`, initialized to 0. These properties are intended to be mutated externally whenever a canvas resize event occurs, thereby updating the engine's view dimensions.
- **Side Effects:** Mutates global static state (`rendererWidth` and `rendererHeight`).
- **Error Handling:** None.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** None.