# PostVolumes (`post-processing/post-volumes.ts`)

This file calculates the cumulative visual effect (PostLook) applied to a camera by iterating through all active PostProcessVolume entities within a scene.

## Look here to
- How do I find the combined visual effect applied to a camera in a scene?
- Where is the logic to determine which PostProcessVolume affects a camera's view?
- How is the final `PostLook` calculated from multiple overlapping volumes?
- How can I modify the filtering criteria for which entities contribute to the look?

## Not here
- The definition of a `Camera` entity: See [entities/camera.md](/entities/camera.md).
- The definition of a `Scene` entity and its objects: See [entities/scene.md](/entities/scene.md).
- The definition of `PostProcessVolume` or `PostLook` structures: See ./post-process-volume.md and ./post-look.md.

## How it works
### Calculating Camera Look
1. The `PostVolumes.lookFor` method is called with a `Scene` and a `Camera`.
2. It initializes an empty array, `found`, to store volumes and their calculated weights.
3. It retrieves the camera's world position (`eye`) from `camera.transform.worldPosition`.
4. It iterates through every `entity` in `scene.objects`.
5. It skips entities that are inactive, not shown, or lack behaviors.
6. It iterates through each `volume` (behavior) of the entity.
7. It skips volumes that are not `PostProcessVolume` instances or are inactive.
8. It calculates the `weight` of the volume at the `eye` position.
9. It checks if the `weight` is greater than 0 AND if any effect defined in `POST_EFFECTS` is enabled for that volume. If both are true, `{ volume, weight }` is pushed to `found`.
10. If `found` is empty, it returns `null`.
11. `found` is sorted based on `volume.priority` (ascending).
12. A neutral `PostLook` is initialized using `PostLooks.neutral()`.
13. It iterates through the sorted `found` array. For each volume, it iterates through all effect names in `POST_EFFECTS`.
14. If the specific effect is enabled on the volume, `PostLooks.mix` is called to blend the current `look` with the effect, using the volume's effect data and its calculated `weight`.
15. The final blended `look` is returned.

## Changing it
### Altering Volume Inclusion Criteria
1. Modify the condition `if (!entity.active || !entity.show || !entity.behaviours.length) continue;` inside `PostVolumes.lookFor` to change which entities are considered.
2. If you need to check for a different property on the entity, ensure the entity structure supports it.
3. If you need to change the filtering logic for volumes, modify the check `if (!(volume instanceof PostProcessVolume) || !volume.active) continue;`.

### Changing the Blending Order
1. Modify the sorting logic: `found.sort((a, b) => a.volume.priority - b.volume.priority);` to change how volumes are ordered before mixing.
2. If you need to change the mixing mechanism itself, you must modify the logic inside the loop calling `PostLooks.mix`.

## Contracts & pitfalls
- The calculation relies on `volume.weightAt(eye)` returning a meaningful, non-negative weight based on the camera's position.
- The final `PostLook` is constructed by sequentially mixing effects; the order of mixing (determined by `volume.priority`) is crucial for the final visual result.
- The system assumes that `POST_EFFECTS` contains all possible effect names that might be enabled on a `PostProcessVolume`.
- If `found` is empty, the method correctly returns `null`, indicating no post-processing effect is active for the camera.

## Configuration
No configuration.
