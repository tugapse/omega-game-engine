# SkyCapture (`reflections/sky-capture.ts`)

This class is responsible for rendering the sky environment into a cubemap texture by drawing individual faces using a specific shader setup.

## Look here to
- How to render a single face of the cubemap, including handling the `sky` renderer.
- Where to ensure the sun disc is excluded when rendering the skybox.
- How to initialize or dispose of the internal `CameraUBO` used for rendering.
- What parameters need to be passed to `draw` when providing a background color instead of a sky renderer.

## Not here
- The definition of the `RendererBehaviour` interface or its implementation details ([behaviours/renderer/renderer-behaviour.md](/behaviours/renderer/renderer-behaviour.md)).
- The structure or binding of the camera data ([core/camera-ubo.ts](/core/camera-ubo.md)).
- The specific logic for the `SkyboxShader` itself ([shaders/skybox-shader.ts](/shaders/skybox-shader.md)).
- The implementation of `CubeTarget` or `CubeViews`.

## How it works
### Drawing a single cubemap face
1. `draw` is called with a `CubeTarget` (`to`), a `face` index, an optional `RendererBehaviour` (`sky`), and a `background` color array.
2. The target face is bound using `to.bindFace(face)`.
3. The canvas is cleared using the provided `background` color.
4. If `sky` is null, the function returns immediately.
5. The internal `camera` is initialized if null, and then bound.
6. The camera is updated using `CubeViews.view(face)` and `CubeViews.projection()`.
7. If the `sky` renderer's shader is a `SkyboxShader`, its `withoutSunDisc` property is set to `true`.
8. `sky.draw()` is executed within a `try...finally` block.
9. In the `finally` block, `withoutSunDisc` is reset to `false` on the shader, and the uniform buffer binding is restored using `gl.bindBufferBase`.

## Changing it
### Modifying the sky rendering pipeline
1. Modify the `draw` method in `SkyCapture` to change how the camera is updated, potentially requiring changes to `CubeViews` or `CameraUBO`.
2. If the sun disc exclusion logic needs to change, modify the `try...finally` block in `draw` to alter the setting of `shader.withoutSunDisc`.
3. To change the default behavior when `sky` is null, modify the initial `gl.clearColor` and `gl.clear` calls in `draw`.

## Contracts & pitfalls
- The `draw` method assumes that the `gl` context passed during construction supports `gl.getIndexedParameter` for retrieving the uniform buffer binding.
- The `draw` method relies on `CubeViews.view(face)` and `CubeViews.projection()` returning valid matrix data for the camera update.
- The `try...finally` block ensures that `shader.withoutSunDisc` is always reset, even if `sky.draw()` throws an error.
- The `camera` instance must be disposed of via `dispose()` to prevent resource leaks.

## Configuration
No configuration.
