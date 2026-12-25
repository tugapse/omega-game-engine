# Scenes (`src/managers/scenes.ts`)

This file manages the lifecycle of scenes within the running application, providing a static interface to load, prepare, and activate different game scenes via a registered `SceneHost`.

## Look here to
- how to trigger a scene change while the game is running
- what to do if a scene fails to prepare during loading
- how to register the system responsible for scene loading (`SceneHost`)
- what happens if `Scenes.load` is called when no host is set
- how to check if a specific scene name is available before loading it

## Not here
- The definition of a `Scene` object: see [entities/scene.md](/entities/scene.md).
- The implementation details of scene preparation or activation: these are delegated to the `SceneHost` implementation.

## How it works
### Loading a scene via `Scenes.load`
1. `Scenes.load(name)` is called, which first checks if `Scenes.host` is set; if not, it throws an error.
2. It verifies that `name` is present in `Scenes.host.names`.
3. A new request counter (`Scenes.request`) is incremented, and the current `Scenes.queue` is chained to execute `Scenes.change(host, name, request)` when the previous queue item resolves.
4. `Scenes.queue` is updated to the promise returned by this chain, ensuring sequential execution.
5. `Scenes.change` is executed, which first checks if the incoming `request` matches the current `Scenes.request`; if not, it immediately returns `false` (meaning it was superseded).
6. `host.prepare(name)` is called; if this fails, the error is caught, checked against the request number, and if it still matches, `host.failed?.` is called before re-throwing.
7. If preparation succeeds, another check verifies the request number; if it doesn't match, the prepared scene is destroyed, and `false` is returned.
8. If the request matches, `host.activate(name, scene)` is called, `Scenes.currentName` is updated to `name`, and `true` is returned.

## Changing it
### Implementing a new SceneHost
1. Implement the `SceneHost` interface, ensuring `names`, `prepare`, and `activate` methods are defined.
2. Call `Scenes.setHost(myHostInstance, initialSceneName)` once at application startup to register the host.
3. If the host needs to signal a failure for a specific scene, implement the optional `failed` callback in the host implementation.

## Contracts & pitfalls
- `Scenes.load` guarantees that the new scene loads while the old one remains visible until the transition point between frames.
- If `Scenes.load` is called multiple times rapidly, only the request corresponding to the highest `Scenes.request` will result in a successful activation (`true`). Older requests will resolve to `false`.
- If `host.prepare(name)` throws, the host's optional `failed` callback is invoked, but the error is still propagated unless the request has been superseded.
- `Scenes.setHost(null)` effectively stops all pending scene loading requests for the previous host.

## Configuration
No configuration.
