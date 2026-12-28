# SceneReadiness (`src/managers/loading/scene-readiness.ts`)

This file manages the asynchronous process of ensuring a `Scene` is fully loaded and prepared for rendering, handling the transition from a partially loaded state to a fully ready state.

## Look here to
- determine the maximum time allowed for a scene to become ready (`ReadinessOptions.limit`).
- implement the logic for drawing a scene multiple times before it is shown (`SceneReadiness.wait`).
- understand how the loading progress is calculated based on file and shader completion (`SceneReadiness.report`).
- modify the criteria for when a scene is considered fully prepared (`SceneReadiness.step`).

## Not here
- The definition of a `Scene` or its components: see [entities/scene.ts](/entities/scene.md).
- The mechanism for tracking loading progress: see [core/loading/loading-work.ts](/core/loading/loading-work.md).
- The logic for pausing rendering between frames: see [core/loading/between-frames.ts](/core/loading/between-frames.md).
- The specific preparation steps for text elements: see [text/text-preparation.ts](/text/text-preparation.md).

## How it works
### During asynchronous work
1. The `during` method is called, capturing the current loading state via `this.from`.
2. A loop continues as long as `going` is true (i.e., the provided `work` promise is not resolved/rejected).
3. Inside the loop, `this.report()` is called to update the progress based on current loading statistics.
4. `Promise.race([betweenFrames(), work])` waits for either the next frame tick or the completion of the `work` promise, allowing progress reporting during the wait.

### Waiting for scene readiness
1. The `wait` method initializes a loop, setting an end time based on `options.limit`.
2. The loop continues as long as `settled < SETTLED` and `draws < MOST_DRAWS`.
3. In each iteration, `betweenFrames()` is awaited, and cancellation is checked.
4. If `LoadingWork.pending > 0`, the scene is not ready; `this.report()` is called, and the loop continues.
5. If pending work is zero, `SceneReadiness.step(scene)` is called. If it returns true and pending work is zero, `settled` increments.
6. Progress is reported using `this.report(settled === SETTLED ? 1 : 1 - 0.85 ** draws)`.
7. The loop terminates upon reaching `SETTLED` or `MOST_DRAWS`, returning `true` if successful, or `false` if cancelled or timed out.

### Single-step scene preparation
1. `SceneReadiness.step(scene)` is called to perform one rendering pass.
2. It finds the main camera and gl context from the scene.
3. It updates the camera's aspect ratio if `gl.drawingBufferHeight` is set.
4. `SceneReadiness.prepare(scene)` is called, which filters active behaviors and runs their `prepareToShow()` method up to `FRAME_BUDGET` time.
5. `TextPreparation.step(scene.objects)` is called.
6. `scene.draw()` is executed.
7. The method returns true only if both preparation steps succeeded AND `LoadingWork.unfinished` matches the state before the step.

## Changing it
### Increasing the maximum number of preparatory draws
1. Modify the `MOST_DRAWS` constant to a higher value.
2. If this change affects performance expectations, review the `wait` method's loop condition.

### Adjusting the time budget for behavior preparation
1. Change the `FRAME_BUDGET` constant.
2. If behaviors rely on this budget, ensure their internal logic can handle the new time constraint.

### Changing how progress is calculated during loading
1. Modify the `FILES_PART` constant.
2. If the weighting changes, ensure the `options.progress` callback in `readinessOptions` is updated to reflect the new expected scale.

## Contracts & pitfalls
- `SceneReadiness.step` assumes `Camera.findMain(scene.objects)` and `scene.glContext` are available for rendering.
- If `SceneReadiness.prepare` fails to complete within `FRAME_BUDGET`, it returns false, potentially causing `wait` to continue waiting even if preparation is lagging.
- The `wait` method relies on `LoadingWork.pending` being an accurate reflection of remaining asynchronous tasks.
- The `during` method relies on `betweenFrames()` to provide a consistent frame timing mechanism.

## Configuration
No configuration.
