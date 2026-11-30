## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **Index** | [behaviours/index.ts](/behaviours/index.ts) |

This component acts as a central aggregation point for various behavior modules within the engine. Its primary responsibility is to export a unified interface to all specialized behavior types, allowing consumers to import a single entry point for accessing different behavioral logic sets.

It serves as a high-level facade within the application architecture. By exporting collections of behaviors—such as rendering behaviors ([/renderer/renderer-behaviour.md](/renderer/renderer-behaviour.md)), entity behaviors ([/entity-behaviour.md](/entity-behaviour.md)), and camera controls ([/camera-fly-behaviour.md](/camera-fly-behaviour.md))—it structures the system, enabling modular and decoupled access to different functional domains of the engine.

## 2. Public API & Interfaces
This file contains no public exports.

## 3. Implementation Details & Side Effects
Structural definitions only; no complex logic or side effects.

## 4. Dependencies & Configuration
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None
- **Internal:** [renderer-behaviour](/renderer/renderer-behaviour.md), [mesh-renderer-behaviour](/renderer/mesh-renderer-behaviour.md), [instanced-mesh-renderer-behaviour](/renderer/instanced-mesh-renderer-behaviour.md), [skinned-mesh-renderer-behaviour](/renderer/skinned-mesh-renderer-behaviour.md), [skybox-renderer](/renderer/skybox-renderer.md), [entity-behaviour](/entity-behaviour.md), [camera-fly-behaviour](/camera-fly-behaviour.md), [sun-behaviour](/sun-behaviour.md), [rotate-behaviour](/rotate-behaviour.md)