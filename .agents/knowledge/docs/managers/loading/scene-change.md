# SceneChange (`src/managers/loading/scene-change.ts`)

This file manages the transition between scenes, handling the display of a loading screen while a new scene is prepared in the background.

## Look here to
- How to force a scene transition to skip the loading screen entirely.
- Where to adjust the maximum time allowed for scene preparation (`LONGEST`).
- How to implement a custom progress update mechanism during scene loading.
- What happens if the loading screen scene fails to load during `showScreen`.

## Not here
- The definition of a `Scene` entity: see [entities/scene.md](/entities/scene.md).
- The mechanism for queuing asynchronous operations: see [core/loading/program-queue.md](/core/loading/program-queue.md).
- The structure of the scene host interface: see [../scenes.md](/managers/loading/scenes.md).

## How it works
### Showing the loading screen
1. `SceneChange.showScreen(name)` is called.
2. It checks if `this.state.screen` is already `name`; if so, it returns immediately.
3. A `SceneReadiness` instance is created with a limit of `LONGEST_SCREEN` and a cancellation callback tied to `this.state.replaced()`.
4. `this.host.prepare(name)` is called to load the loading screen scene.
5. If loading fails, a warning is logged, and the function returns without changing the scene.
6. `ready.wait(scene)` blocks until the loading screen is ready or the timeout/cancellation occurs.
7. If `this.state.replaced()` is true, the scene is destroyed and the function exits.
8. Otherwise, `this.host.activate(name, scene)` makes the loading screen visible, and `this.state.screen` is updated.

### Preparing a scene behind the loading screen
1. `SceneChange.prepareBehind(name)` is called.
2. A `SceneReadiness` instance is created with a limit of `LONGEST` and a progress callback tied to `this.state.progress()`.
3. `ProgramQueue.begin()` is called to start queuing operations.
4. `ready.during(this.host.prepare(name, { behindScreen: true }))` executes the preparation while tracking progress.
5. `ready.wait(scene)` blocks until the background preparation is complete or cancelled.
6. If not replaced, `state.progress(1)` is called, and `SceneChange.pause()` is used to enforce a minimum display time (`SHORTEST`).
7. If not replaced, the scene is returned; otherwise, it is destroyed and `null` is returned.
8. `ProgramQueue.end()` is called in the `finally` block.

## Changing it
### Adjusting minimum loading screen duration
1. Modify the constant `SHORTEST` at the top of the file.
2. If the change affects the timing logic, ensure the `SceneChange.pause` call within `prepareBehind` correctly calculates the remaining time based on `performance.now() - shown`.

### Changing the maximum scene preparation time
1. Modify the constant `LONGEST` at the top of the file.
2. If this change impacts the timeout behavior, verify that the `SceneReadiness` instance in `prepareBehind` correctly uses this new limit.

## Contracts & pitfalls
- `SceneChangeState.replaced()` must accurately reflect whether a newer scene request has superseded the current transition.
- The `SceneReadiness` instances rely on the cancellation callbacks (`() => this.state.replaced()`) to correctly abort long-running operations when a replacement occurs.
- `prepareBehind` relies on `ProgramQueue` being correctly managed (started and ended) to maintain execution order.
- The `showScreen` method assumes that if `this.host.prepare(name)` throws, the transition should fail gracefully without activating any scene.

## Configuration
No configuration.
