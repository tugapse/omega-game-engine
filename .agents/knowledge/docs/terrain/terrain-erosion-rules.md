# TerrainErosionBehaviour (`src/terrain/terrain-erosion-rules.ts`)

This file implements the erosion logic as a behavior attached to a Terrain entity, managing erosion rules and applying the simulation when triggered.

## Look here to
- How do I configure the erosion to run immediately after terrain generation?
- Where can I change the default erosion rules applied to the terrain?
- How is the erosion simulation triggered for a specific set of chunks?
- What is the difference between 'hydraulic' and 'thermal' erosion application?
- How should I ensure the erosion rules are correctly saved and loaded with the scene?

## Not here
- The definition of the erosion rules themselves: found in [./ruled-erosion.md].
- The base implementation of behavior serialization: found in [behaviours/entity-behaviour.md].
- The core terrain structure and chunk access: found in [./terrain-data.md].

## How it works
### Applying Erosion Simulation
1. The `apply` method is called, optionally receiving an array of `TerrainChunkData` targets and an `inStroke` flag.
2. If `inStroke` is false, `t.beginStroke('heights')` is called on the associated `TerrainBehaviour` (`t`).
3. The system identifies target chunks and saves neighboring chunks (within a 1-unit radius in X and Z) to a `Set` and saves them to `t.history` to prevent double processing.
4. `RuledErosion.erode` is called, passing the terrain (`t`), the instance's `this.rules`, and the target chunks.
5. If `inStroke` is false, `t.endStroke()` is called.
6. The method returns `true` if terrain heights were modified by the erosion simulation.

### Deserializing State
1. The `fromJson` method is called with a `JsonSerializedData` object.
2. The base behavior state is deserialized via `super.fromJson(jsonObject)`.
3. The `rules` object is extracted from the JSON.
4. The instance's `this.rules` are initialized by merging `DEFAULT_EROSION_RULES` with the loaded `rules` from the JSON.

## Changing it
### Modifying Erosion Trigger Timing
1. Change the boolean property `afterGenerate` to control if erosion runs immediately after relief generation.
2. Change the boolean property `onGrow` to control if erosion runs for every chunk grown.

### Customizing Erosion Rules
1. Modify the `rules` property directly on an instance to use a custom `ErosionRules` object instead of `DEFAULT_EROSION_RULES`.
2. Ensure the custom rules are correctly serialized by overriding `toJsonObject` if necessary, as the default serialization includes `rules`.

## Contracts & pitfalls
- The `apply` method relies on the existence of an associated `TerrainBehaviour` via the `terrain` getter; if `this.parent` is missing or does not contain `TerrainBehaviour`, `apply` returns `false`.
- The `apply` method saves neighbors within a 1-unit radius of the target chunks to `t.history` to ensure boundary conditions are respected during erosion calculation.
- When deserializing, the `rules` are merged over `DEFAULT_EROSION_RULES`, meaning any missing keys in the loaded JSON will default to the values in `DEFAULT_EROSION_RULES`.

## Configuration
No configuration.
