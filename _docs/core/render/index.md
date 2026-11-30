## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Index** | [core/render/index.ts](/core/render/index.ts) |

This file serves as a central aggregation point for the rendering subsystem of the engine. Its primary responsibility is to export a comprehensive set of modules related to the rendering pipeline, including core components like the render pipeline definition, individual render passes, and various data structures necessary for modern graphics rendering.

It acts as a public facade for the entire rendering module. By exporting numerous sub-modules, it allows consumers to access specific, granular parts of the rendering architecture—such as [render-pipeline](/core/render/render-pipeline.md) or [frame-data](/core/render/frame-data.md)—without needing to know the exact internal structure of the rendering package.

## 2. Public API & Interfaces
This file contains no public exports.

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [engine-quality](/core/render/engine-quality.md), [render-pipeline](/core/render/render-pipeline.md), [render-pass.interface](/core/render/render-pass.interface.md), [pass](/core/render/pass.md), [render-target](/core/render/render-target.md), [fullscreen-program](/core/render/fullscreen-program.md), [frame-data](/core/render/frame-data.md), [post-effect](/core/render/post-effect.md), [lights-ubo](/core/render/lights-ubo.md), [shadows](/core/render/shadows.md), [instancing](/core/render/instancing.md)