# TerrainPropEntries (`src/terrain/terrain-prop-entries.ts`)

This file defines the structure and management logic for prop entries used by terrain scattering behaviours, handling the loading and configuration of individual props.

## Look here to
- How to define the properties of a single prop entry in a terrain behaviour library.
- Where to find the maximum number of entries allowed in a prop library.
- How to asynchronously load a set of specified props into the `PropLibrary`.
- What the reference sizes (`PROP_METRES`) are for different prop categories.
- How the `PropLibrary` tracks loading state and updates its version.

## Not here
- The actual rendering logic for a single prop variant: handled by the `InstancedMeshRendererBehaviour` ([behaviours/renderer/instanced-mesh-renderer-behaviour.md]).
- The definition of a prop asset itself: found in `PropSet` ([props/prop-set.md]).
- The core resource loading mechanism: managed by `Resources` ([core/resources/resources.md]).
- The definition of a terrain entity: found in `SceneEntity` ([entities/entity.md]).

## How it works
### Loading a Prop Asset
1. A request for a prop asset is made via `PropLibrary.get(asset)`.
2. If the asset is not in `this.sets`, it checks `this.loading` to see if loading is already in progress.
3. If not loading, `Resources.for(this.gl).getProp(asset)` is called to fetch the prop asynchronously.
4. On success, the `PropSet` is stored in `this.sets`, and `this.version` is incremented.
5. On failure, a warning is logged, and `this.sets` is set to `null` for that asset.
6. The loading promise is removed from `this.loading` and `this.version` is incremented upon completion.

### Pre-loading Assets
1. `PropLibrary.ready(assets)` iterates through the provided `assets`.
2. For any asset not starting with `BUILTIN_PROP`, `this.get(a)` is called to initiate loading.
3. `Promise.all` is used to wait for all initiated loading promises to resolve.

## Changing it
### Adjusting Prop Entry Limits
1. Modify `MAX_PROP_ENTRIES` to change the maximum number of entries a library can hold.
2. Modify `ENTRY_VARIANTS` if the number of variants per prop needs adjustment.

### Modifying Prop Scaling Reference Sizes
1. Update the values within `PROP_METRES` (e.g., `tree`, `stone`) to change the base size multiplier for props.
2. Ensure any consuming logic correctly uses these values as multipliers against the prop's baked size.

## Contracts & pitfalls
- The `PropLibrary.get()` method returns `null` immediately if the prop is not yet loaded, even if a loading promise exists.
- The `version` property increments every time *any* prop finishes loading or fails to load, signaling a change in the library's state for consumers.
- `get()` relies on `Resources.for(this.gl).getProp(asset)` to handle the actual fetching; failure results in the prop being excluded (`null` set).
- `PropSet` assets must be in the format `asset://<id>` or a URL, and `builtin:<name>` entries are handled internally by the system.

## Configuration
No configuration.
