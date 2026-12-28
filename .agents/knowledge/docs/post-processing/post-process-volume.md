# PostProcessVolume (`src/post-processing/post-process-volume.ts`)

This file defines `PostProcessVolume`, an `EntityBehaviour` that applies visual effects (like bloom, depth of field, etc.) to cameras within a specified spatial area or globally.

## Look here to
- How do I change the spatial bounds or blending distance for a volume effect?
- Where is the logic to determine if a camera is inside the volume's influence area?
- How should I modify the serialization/deserialization process for the volume's effects?
- What are the default intensity values for the various post-processing looks?
- How can I programmatically enable or update the parameters of a specific effect?

## Not here
- The definition of the individual post-processing looks (e.g., `BloomLook`, `GradingLook`): defined in `./post-look`.
- The base class implementation for entity behaviors: `behaviours/entity-behaviour.md`.
- The structure for serializing/deserializing data: `interfaces/json-serialized-data.md`.

## How it works
### Applying effects to a camera
1. The system checks if `isGlobal` is true or if the calculated `weightAt(eye)` is non-zero.
2. If global or within bounds, the volume's effects are applied, with effects accumulating based on `priority`.
3. The `weightAt(eye)` method calculates the influence: it returns `weight` if global, or if the camera is exactly within the entity's bounding box.
4. If not global, it checks if the camera is within the volume's bounding box using matrix transformations (`mat4.invert`, `vec3.transformMat4`).
5. If outside the box, it calculates the distance (`away`) from the nearest point on the box to the camera and returns a weighted value based on `blend`.

### Serialization/Deserialization
1. `toJsonObject()` gathers the volume's state (`isGlobal`, `priority`, `weight`, `blend`) and iterates over all defined `POST_EFFECTS` to serialize their current state using `PostProcessVolume.write`.
2. `fromJson(json)` restores the state by setting the core fields and then iterating over `POST_EFFECTS` to restore each effect's state using `PostProcessVolume.read`.

## Changing it
### Adjusting the spatial influence calculation
1. Modify the `blend` property on `PostProcessVolume` to change the falloff distance.
2. Adjust the logic inside `weightAt(eye)` if the bounding box calculation needs refinement (e.g., changing how `nearest` is calculated).
3. Ensure that any calling code respects the `blend` value when determining effect application.

### Modifying default effect parameters
1. Locate the constructor of `PostProcessVolume`.
2. Change the initial values passed when spreading the effects from `PostLooks.effects()` (e.g., changing `intensity: 0.5` for `depthOfField`).
3. If the change affects serialization, ensure `PostProcessVolume.write` handles the new default structure correctly.

## Contracts & pitfalls
- The `weightAt(eye)` calculation relies on `this.parent.transform.modelMatrix` being valid and invertible for accurate spatial checks.
- The `read` method assumes that if an effect property is a `Color`, the corresponding JSON value will contain `r`, `g`, `b`, and optionally `a`.
- Effects accumulate by priority; changes to `priority` must be coordinated with other volumes to ensure correct blending order.
- `setEffect` requires the caller to provide a complete object structure, including setting `enabled: true` if they wish to activate the effect.

## Configuration
No configuration.
