# Prefabs (`src/prefab/prefab.ts`)

This file defines the data structures and core logic for creating, managing, and instantiating reusable prefab assets from entities or models within the application.

## Look here to
- How do I convert a live entity structure into a reusable `PrefabData` asset?
- What is the process for loading a prefab asset from a URI and placing it into a scene?
- How can I modify an existing prefab instance after it has been placed in a scene?
- Where is the logic for merging instance overrides back into the original prefab data?
- How is the ID mapping handled when creating copies of prefabs to ensure uniqueness?

## Not here
- The specific implementation details of rendering behaviours are in [behaviours/renderer/renderer-behaviour.md](/behaviours/renderer/renderer-behaviour.md).
- The underlying resource loading mechanism is handled by [core/resources/resources.ts](/core/resources/resources.md).
- The core entity structure and its serialization are defined in [entities/entity.ts](/entities/entity.md).
- Scene management, including texture loading during instantiation, is delegated to [managers/scene-manager.ts](/managers/scene-manager.ts).

## How it works
### Creating a Prefab from an Entity
1. Call `Prefabs.subtree(root)` to traverse the entity and collect all non-transient descendants in depth-first order.
2. `Prefabs.fromEntity` maps these entities to `JsonSerializedData` objects.
3. The root entity's transform is modified to remove parent references, and `prefabUri`/`prefabHash` are cleared.
4. The resulting `PrefabData` is constructed, including texture maps derived from `Scene.textureMapsOf(renderers)`.

### Importing a Model as a Prefab
1. `Prefabs.fromModel` calls `ModelInstantiator.instantiate` using the provided WebGL context and model URI.
2. The resulting root entity is passed to `Prefabs.fromEntity` to generate the `PrefabData`.
3. Import settings (scale, collider, textureMap) are packaged into the `PrefabSource` metadata.

### Instantiating a Prefab into a Scene
1. `Prefabs.instantiate` first checks if the input `data` conforms to `PrefabData` using `Prefabs.isData`.
2. ID remapping occurs: either IDs are kept if `options.keepIds` is true, or `Prefabs.remapIds` generates new UUIDs for all internal IDs.
3. `PrefabOverrides.apply` merges any provided `options.overrides` onto the remapped objects.
4. `SceneManager.instaciateAndLoadSceneTextures` loads necessary textures for the scene.
5. `SceneManager.instaciateSceneObjects` builds the `SceneEntity` objects in the scene.
6. The root entity is finalized: `prefabUri`, `prefabIds`, and `prefabOverrides` are set if `options.prefabUri` is present.
7. The entities are added to the scene via `scene.addEntity` in order.

### Spawning a Prefab in a Scene (Runtime)
1. `Prefabs.spawn` checks the `Prefabs.spawned` WeakMap to see if the prefab has been preloaded for this scene.
2. If not loaded, `Prefabs.preload` fetches the `PrefabData` by loading the text URI via `Resources.for().getLoader().loadText(uri)`.
3. `Prefabs.instantiate` is called with the loaded data to create the scene entities.
4. The root entity is positioned according to `options.position` and added to the scene.

## Changing it
### Modifying Prefab Structure Version
1. Update the `PREFAB_VERSION` constant in `src/prefab/prefab.ts`.
2. Update the corresponding version check logic in any consuming code (if applicable, though this file does not show consumers).

### Changing how Model Instantiation Resolves Textures
1. Modify the `resolveImage` function passed to `ModelInstantiator.instantiate` within `Prefabs.fromModel`.
2. Ensure that the logic correctly prioritizes `textureMap` provided in `options` over the default `options.resolveImage`.

### Altering ID Remapping Behavior
1. Modify `Prefabs.remapIds` to change the default ID generation function, or adjust how `newId` is used when calling `Prefabs.fromInstance`.

## Contracts & pitfalls
- `PrefabData.objects` must contain `JsonSerializedData` objects that are fully serializable/deserializable.
- When calling `Prefabs.fromEntity`, the root entity's `prefabUri` and `prefabHash` are explicitly cleared, meaning the resulting data is not an instance link.
- `Prefabs.instantiate` relies on `SceneManager.instaciateSceneObjects` to correctly build entities; if that fails, an error is thrown.
- `Prefabs.spawn` requires a valid `scene.glContext` or falls back to `Resources.for().gl`, which must be available.
- `Prefabs.spawned` uses a `WeakMap` keyed by `Scene`; this ensures memory cleanup when the scene is destroyed, but relies on the `Scene` object being garbage collected.

## Configuration
No configuration.
