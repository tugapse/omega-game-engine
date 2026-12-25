# CloudDome (`src/sky/cloud-dome.ts`)

This file manages the rendering pipeline for volumetric clouds, drawing multiple layered textures into a 2D array texture to simulate motion and depth across frames.

## Look here to
- How to advance the cloud rendering state for a new frame using `step`.
- What parameters define the physical properties of the clouds (`CloudVolume`).
- Where to find the texture unit constant for cloud maps (`CLOUD_DOME_UNIT`).
- How to check if the cloud state has significantly changed between frames (`CloudDome.changed`).
- How to initialize the necessary WebGL resources (texture, framebuffer) for a specific screen size.

## Not here
- The definition of the cloud shape or movement vectors: these are defined in the `CloudVolume` interface.
- The actual shader logic for rendering the cloud volume: this is handled by `FullScreenProgram` using shaders from `shaders/shader-sources.ts`.
- The specific texture unit bindings for cloud maps or noise: these are defined in `CLOUD_MAP_UNIT` and `CLOUD_NOISE_UNIT` within `./cloud-map` and `./cloud-noise`.

## How it works
### Rendering a Cloud Frame
1. The entry point is `CloudDome.step(volume, size, frame)`, which checks if the frame has changed.
2. If the size changes, `create(size)` is called to reinitialize WebGL resources.
3. It checks if the current volume differs significantly from the last drawn volume using `CloudDome.changed(last, volume)` to set `this.hurried`.
4. If `this.now` is null, `begin(volume)` initializes the current drawing state.
5. The number of frames to draw (`frames`) is determined based on `this.hurried` or screen size, defaulting to `FRAMES` (32).
6. `this.done` is incremented based on the calculated frame count.
7. `draw(this.now!, from, Math.round(this.done * size) - from)` renders the current strip.
8. If `this.done >= 1`, `finish(volume)` is called to commit the current frame, update the shown layers, and begin the next frame's state.

### Initializing Resources
1. `create(size)` is called when the required `size` differs from `this.size`.
2. It deletes existing texture resources if present.
3. A new `WebGLTexture` is created and configured as a `TEXTURE_2D_ARRAY` with `LAYERS` (3) slices.
4. `bind()` is called to set the texture unit for the cloud dome.

## Changing it
### Adjusting Cloud Motion Sensitivity
1. Modify the `STRAY` constant to change the maximum distance (km) between two volumes before they are considered different.
2. If the change affects how the view is calculated, review `view(move)` to see how `move` is used relative to the drawn layers.

### Changing Frame Rate/Quality
1. Modify `FRAMES`, `FINE_FRAMES`, or `HURRY` constants to alter the default rendering steps or the fallback steps when motion is detected.
2. If changing the frame logic requires a different fallback, update the conditional logic inside `step()` where `frames` is determined.

## Contracts & pitfalls
- The `CloudDome` relies on the `WebGL2RenderingContext` (`gl`) passed in the constructor to perform all rendering operations.
- `CloudDome.changed` relies on the `STRAY` constant for distance comparison; values exceeding this threshold trigger a state change.
- The `step` method assumes that if `this.done >= 1`, the `finish` method can successfully update the layer indices (`this.drawing`, `this.shown`).
- The `draw` method requires that `CloudMap.bind(gl)` and `CloudNoise.bind(gl)` have correctly bound their respective textures to the correct units (`CLOUD_MAP_UNIT`, `CLOUD_NOISE_UNIT`) before drawing.

## Configuration
No configuration.
