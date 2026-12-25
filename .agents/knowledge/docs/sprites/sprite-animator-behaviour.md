# SpriteAnimatorBehaviour (`src/sprites/sprite-animator-behaviour.ts`)

This file manages the playback of named sprite clips on an entity by controlling the frame displayed by the associated SpriteRendererBehaviour.

## Look here to
- How do I start the animation when the entity first initializes?
- Where do I define the set of available animation clips (e.g., "walk", "jump")?
- How can I change the playback speed of all animations globally for this behaviour?
- How do I programmatically trigger a specific named animation clip?
- What is the mechanism for persisting the current animation state when saving/loading the entity?

## Not here
- The definition of a single animation frame sequence: defined in the `SpriteClip` interface.
- The logic for rendering the frame onto the entity: handled by `SpriteRendererBehaviour` ([sprites/sprite-renderer-behaviour.md](/sprites/sprite-renderer-behaviour.md)).
- The base class functionality for entity state management: provided by `EntityBehaviour` ([behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md)).
- The structure for serialization/deserialization: defined by `JsonSerializedData` ([interfaces/json-serialized-data.md](/interfaces/json-serialized-data.md)).

## How it works
### Initialization Flow
1. The `SpriteAnimatorBehaviour` is instantiated.
2. If the entity has not started (`!this.started`), the system finds the clip specified by `this.defaultClip`, falling back to the first clip in `this.clips`.
3. If a valid starting clip is found and no clip is currently playing (`!this.player.clip`), `this.play(first.name)` is called.

### Update Flow
1. In `update(elapsed)`, if the entity has not started, the initialization flow (described above) runs.
2. The `this.player.advance(elapsed * this.speed)` method is called to advance the current clip based on elapsed time scaled by `this.speed`.
3. If `this.player.advance` returns true (indicating a state change), `this.apply()` is called to update the renderer.
4. `this.apply()` retrieves the `SpriteRendererBehaviour` from the entity's parent and sets its `frame` property to `this.player.frame` if a frame is available.

### Playing a Clip Flow
1. `play(name, restart)` is called.
2. It searches `this.clips` for a clip matching `name`. If not found, it returns false.
3. If `restart` is false and the currently playing clip is already the target clip, it returns true immediately.
4. `this.player.start(clip)` is called to begin the new clip.
5. `this.apply()` is called to immediately reflect the change.

## Changing it
### Modifying the default starting animation
1. Modify the `defaultClip` property on an instance of `SpriteAnimatorBehaviour`.
2. Ensure the name set in `defaultClip` exactly matches a `name` property within the `clips` array.

### Changing the animation speed
1. Modify the `speed` property on an instance of `SpriteAnimatorBehaviour`.
2. This change is persisted via `toJsonObject` and loaded via `fromJson`.

## Contracts & pitfalls
- The `SpriteClip` structure requires `frames` to be an array of frame numbers, and `fps` must be a positive number for correct timing.
- The `play` method relies on the `SpriteClipPlayer` correctly identifying if a clip is already playing; if this state is inconsistent, subsequent calls might fail to restart.
- The `apply` method assumes the entity's parent has a `SpriteRendererBehaviour` available via `parent?.getBehaviour(SpriteRendererBehaviour)`.
- When deserializing, `this.clips` must be an array structure matching the expected format for `SpriteClipPlayer.readClip` to function correctly.

## Configuration
No configuration.
