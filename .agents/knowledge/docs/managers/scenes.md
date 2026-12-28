# Scenes (`src/managers/scenes.ts`)

This file manages the lifecycle of scenes within the running application, handling transitions, loading screens, and scene activation via a `SceneHost`.

## Look here to
- How do I initiate a scene change, including specifying a loading screen?
- Where is the logic to determine if a scene should load "plainly" without a loading screen?
- How is the scene transition flow managed to ensure atomic updates between frames?
- What happens if a scene fails to prepare during a transition?
- How do I register the scene names available to the application?

## Not here
- The definition of a `Scene` object: see [entities/scene.md](/entities/scene.md).
- The specific implementation details of the `SceneHost` interface: see the interface definition in this file.
- The logic for managing the loading screen state itself: see `SceneChange` in `./loading/scene-change`.

## How it works
### Initializing the Scene Manager
1. Call `Scenes.setHost(host, current)` to establish the `SceneHost` and set the initial running scene name (`Scenes.currentName`). This increments `Scenes.request`.

### Loading a Scene
1. Call `Scenes.load(name, options)` to request a scene change.
2. Validation checks ensure `Scenes.host` exists and `name` is in `host.names`.
3. `Scenes.screenFor` determines the appropriate loading screen name based on `options` and `host` capabilities.
4. A new request counter is incremented, and `Scenes.target` and `Scenes.part` are set.
5. The request is queued onto `Scenes.queue`, which executes `Scenes.change(host, name, request, screen)` after any previous queued operation finishes.
6. The promise returned by `Scenes.load` resolves to `true` if the request is the latest one, or `false` if it was superseded.

### Scene Transition (`Scenes.change`)
1. The function first checks if the current request number matches `Scenes.request`; if not, it returns `false` (it was replaced).
2. A `SceneChange` instance is created, encapsulating the transition logic and providing callbacks for tracking replacement and progress.
3. If a `screen` is specified, `change.showScreen(screen)` is awaited.
4. If not replaced, the scene is prepared: either `change.prepareBehind(name)` (if a screen is up) or `host.prepare(name)` (if no screen is up) is called.
5. If preparation succeeds and the request is still current, `Scenes.show` is called, activating the scene and setting `Scenes.currentName`.
6. If preparation fails, `host.failed?.` is called, and `Scenes.goBack` is attempted to restore the previous scene if possible.

### Restoring After Failure (`Scenes.goBack`)
1. If a scene fails to prepare, this function checks if a previous scene (`before`) exists and is not the same as the failed scene.
2. It attempts to prepare the `before` scene using `host.prepare(before, { behindScreen: true })`.
3. If successful and not replaced, `Scenes.show` is called to restore the previous scene.

## Changing it
### Modifying Loading Screen Logic
1. Adjust the logic within `Scenes.screenFor` to change when `loadingScreen` is `false` or when deciding between `host.loadingScreen` and `null` based on `Scenes.currentName`.
2. Ensure any changes to the fallback logic in `Scenes.screenFor` are tested against the `SceneHost` interface contract.

### Changing Scene Preparation Flow
1. Modify `Scenes.change` to alter the sequence of calls (e.g., swapping `host.prepare` and `change.prepareBehind`).
2. If the order changes, ensure the `SceneChange` callbacks (`replaced`, `progress`) are correctly adapted to the new flow.
3. Update the logic in `Scenes.goBack` if the failure recovery mechanism needs to change its preparation parameters.

## Contracts & pitfalls
- `Scenes.load` throws if `Scenes.host` is null or if the requested `name` is not in `host.names`.
- The transition is atomic: the new scene only takes over after the previous one finishes its update cycle, as enforced by the queueing mechanism.
- A request can be superseded: if `Scenes.request` changes between calling `Scenes.load` and `Scenes.change`, the operation is silently dropped/returns `false`.
- `Scenes.part` (progress) is non-decreasing; it only increases or stays the same during a load.
- `Scenes.setHost` dropping pending requests: Calling `setHost(null)` drops any requests currently in the queue.

## Configuration
No configuration.
