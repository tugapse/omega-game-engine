# ScenePhysicsSettings (`physics/scene-physics-settings.ts`)

This class defines and manages the physics parameters that a specific scene can override from the global game physics settings.

## Look here to
- How do I override the global gravity for a specific scene?
- Where is the logic to serialize scene physics settings to JSON for saving?
- How should I load physics settings from a saved JSON structure?
- What are the default ranges for `stepsPerSecond` and `maxStepsPerFrame`?

## Not here
- The structure of the game's base physics options: defined in `PhysicsWorldOptions` (referenced in `physics/scene-physics-settings.ts`).
- The definition of `JsonSerializedData`: located in `interfaces/json-serialized-data.md`.

## How it works
### Applying scene overrides to world options
1. Start with a copy of the base `game` options passed to `over(game: PhysicsWorldOptions)`.
2. If `this.ownGravity` is true, update the options' gravity using `this.gravity`.
3. If `this.ownSteps` is true, set `options.fixedTimeStep` to `1 / this.stepsPerSecond` and `options.maxSubSteps` to `this.maxStepsPerFrame`.
4. Return the modified options object.

### Serializing settings to JSON
1. Check if either `this.ownGravity` or `this.ownSteps` is true. If not, return `undefined`.
2. Otherwise, construct and return a `JsonSerializedData` object containing `ownGravity`, `gravity`, `ownSteps`, `stepsPerSecond`, and `maxStepsPerFrame`.

### Deserializing settings from JSON
1. Instantiate a default `ScenePhysicsSettings` object to establish base values.
2. Set `this.ownGravity` and `this.ownSteps` based on the input JSON.
3. Parse `gravity` components (x, y, z) using a helper function that clamps values between defined minimums/maximums.
4. Set `this.stepsPerSecond` using the `number` helper, respecting `ScenePhysicsSettings.STEPS_PER_SECOND`.
5. Set `this.maxStepsPerFrame` using the `number` helper, respecting `ScenePhysicsSettings.STEPS_PER_FRAME`.

## Changing it
### Adjusting default physics step ranges
1. Modify the `STEPS_PER_SECOND` or `STEPS_PER_FRAME` static arrays in `ScenePhysicsSettings`.
2. If these defaults are used in `fromJson`, ensure the input JSON structure remains compatible with the new ranges.

### Changing the gravity default
1. Update the `gravity` property initialization in `ScenePhysicsSettings` to reflect the new default gravity vector.
2. If the change affects how gravity is serialized, verify the `toJson` logic.

## Contracts & pitfalls
- The `over` method assumes that if `this.ownGravity` is true, the `gravity` object contains valid numeric coordinates.
- The `fromJson` method relies on the `number` helper to clamp values; inputs outside the defined ranges will snap to the boundary values.
- If `toJson` returns `undefined`, the calling system must correctly interpret this as "use game defaults."
- The `maxStepsPerFrame` deserialization uses `Math.round()`, which might introduce slight discrepancies if the saved value was not an integer.

## Configuration
No configuration.
