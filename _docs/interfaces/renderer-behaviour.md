## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| IRendererBehaviour | [interfaces/renderer-behaviour.ts](/interfaces/renderer-behaviour.ts) |

This interface defines the contract for any object intended to manage rendering behavior within the application. Its primary responsibility is to encapsulate the necessary methods and properties required to interact with a WebGL2 rendering context, ensuring a standardized way to handle graphics operations across different rendering implementations.

It serves as a foundational abstraction layer within the rendering subsystem. By enforcing this interface, the application can treat various concrete renderer implementations uniformly, allowing components like a high-level scene manager to depend only on the `IRendererBehaviour` contract rather than specific rendering backend details.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| IRendererBehaviour | Interface | Defines the structure for a renderer implementation, requiring access to the WebGL2 context and a method to set that context. |
| setGl | Method | Sets the internal WebGL2RenderingContext for the renderer instance. |

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** None