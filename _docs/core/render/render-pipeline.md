## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **RenderPipeline** | [src/core/render/render-pipeline.ts](/src/core/render/render-pipeline.ts) |

This component manages the entire rendering process for a scene, orchestrating the sequence of operations from geometry rendering to final screen output. Its primary responsibility is to execute a multi-stage rendering pipeline, which includes generating shadow maps, rendering the scene into off-screen targets, applying post-processing effects, and finally tone-mapping the result to the display canvas.

The [RenderPipeline](/src/core/render/render-pipeline.ts) acts as the central service for visualization within the application architecture. It consumes configuration from [RenderPipelineSettings](/src/core/render/render-pipeline.ts) and utilizes various specialized components like [GeometryPass](/src/core/render/pass.md) and [ShadowAtlasPass](/src/core/render/pass.md) to perform its duties. It is responsible for managing the lifecycle of rendering resources, such as [RenderTarget](/src/core/render/render-target.md).

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `RenderPipelineSettings` | Class | Holds all configurable parameters for the rendering pipeline, including quality presets and tone mapping settings. |
| `ToneMapping` | Enum | Defines the available color space mapping techniques for converting HDR to LDR display values. |
| `RenderPipeline` | Class | The main orchestrator class that executes the rendering loop, manages views, and handles resource setup. |
| `RenderPipeline.instanciate()` | Function | Factory method to create a new instance of the [RenderPipeline](/src/core/render/render-pipeline.ts). |
| `RenderPipeline.suggestedQuality(gl?)` | Static Method | Determines an appropriate [RenderQuality](/src/core/render/engine-quality.md) based on the detected hardware or environment. |
| `RenderPipeline.isMobileGpu(gl?)` | Static Method | Checks if the provided WebGL context belongs to a mobile GPU family. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `draw()` method drives the pipeline. It first iterates over texture cameras to render specific views, then renders the main camera view to the canvas. The rendering process involves calculating shadow maps via [ShadowAtlasPass](/src/core/render/pass.md), executing the [GeometryPass](/src/core/render/pass.md), running user-defined passes via `addPass`, applying sequential post-effects using ping-pong rendering between [RenderTarget](/src/core/render/render-target.md)s, and finally copying the result to the output target using tone mapping parameters from [RenderPipelineSettings](/src/core/render/render-pipeline.ts). Dynamic resolution adjustment monitors frame times against a target budget.
- **Side Effects:** Mutates global state by interacting with the WebGL context (`_gl`), which involves binding framebuffers, enabling/disabling depth/blend/cull states, and updating GPU Uniform Buffer Objects (`CameraUBO`, `LightsUBO`). It also manages internal resource allocation and disposal (`disposeTargets`, `disposeView`).
- **Error Handling:** The `draw()` method includes `try...finally` blocks when rendering to texture cameras to ensure `Camera.setMainCamera(main)` is called even if rendering fails.

## 4. Dependencies & Configuration
**Environment & Configuration:**
- No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `performance` (for timing).
- **Internal:**
    - [../../entities/Scene](/src/core/entities/scene.md)
    - [../../entities/Camera](/src/core/entities/camera.md)
    - [../../enums/class-type.enum](/src/core/enums/class-type.enum.md)
    - [../../interfaces/JsonSerializedData](/src/core/interfaces/json-serialized-data.md)
    - [../../shaders/shader-sources/ShaderSources](/src/core/shaders/shader-sources.md)
    - [../camera-ubo/CameraUBO](/src/core/render/camera-ubo.md)
    - [../json-serializable/JsonSerializable](/src/core/render/json-serializable.md)
    - [../object-instanciator/ObjectInstanciator](/src/core/render/object-instanciator.md)
    - [../range/NumberRange](/src/core/render/range.md)
    - [./frame-data/buildFrameData](/src/core/render/frame-data/frame-data.md)
    - [../../behaviours/renderer/renderer-behaviour/RendererBehaviour](/src/core/behaviours/renderer/renderer-behaviour.md)
    - [./lights-ubo/LightsUBO](/src/core/render/lights-ubo.md)
    - [./fullscreen-program/FullscreenProgram](/src/core/render/fullscreen-program.md)
    - [./pass/GeometryPass](/src/core/render/pass/geometry-pass.md)
    - [./pass/ShadowAtlasPass](/src/core/render/pass/shadow-atlas-pass.md)
    - [./shadows/planShadows](/src/core/render/shadows/shadows.md)
    - [./shadows/ShadowFilter](/src/core/render/shadows/shadow-filter.md)
    - [./engine-quality/EngineQuality](/src/core/render/engine-quality/engine-quality.md)
    - [./post-effect/PostEffect](/src/core/render/post-effect/post-effect.md)
    - [./post-effect/RetroEffect](/src/core/render/post-effect/retro-effect.md)
    - [./render-pass.interface/IRenderPass](/src/core/render/render-pass.interface.md)
    - [./render-target/RenderTarget](/src/core/render/render-target.md)
    - [./render-target/RenderTargetColor](/src/core/render/render-target-color.md)
    - [../resources/resources/Resources](/src/core/resources/resources.md)