## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **IRenderPass & RenderContext** | [core/render/render-pass.interface.ts](/core/render/render-pass.interface.ts) |

This component defines the essential contracts for rendering operations within the engine. It establishes the `IRenderPass` interface, which dictates the lifecycle methods (`initialize`, `execute`, `cleanup`, `resize`, `setGl`) that any rendering stage must implement. It also defines `RenderContext`, a structure that packages all necessary resources—such as the `WebGL2RenderingContext`, current `FrameData`, and rendering targets—that a specific pass needs during execution.

This interface serves as a core architectural blueprint for the rendering pipeline. It decouples the logic of individual rendering passes from the pipeline management system, allowing different rendering stages (e.g., shadow mapping, G-buffer generation, post-processing) to interact with the engine state via standardized methods. It is fundamental to the rendering service layer.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RenderContext` | Interface | Provides the necessary environment data for a rendering pass to execute, including the WebGL context, frame data, and rendering targets. |
| `IRenderPass` | Interface | Defines the contract for any rendering pass, requiring methods for setup, execution, cleanup, and handling viewport changes. |

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [../../entities](/../../entities.md), [./frame-data](/./frame-data.md), [./render-target](/./render-target.md)