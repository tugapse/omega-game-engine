# WaterVolumeBehaviour (`src/water/water-volume-behaviour.ts`)

This file defines the `WaterVolumeBehaviour`, which models the physical properties and visual influence of a water surface volume for rendering and simulation purposes.

## Look here to
- How to change the wave characteristics like `waveHeight` or `waveLength`?
- Where is the water surface height calculated for specific world coordinates?
- How to control the visual effects like `underwaterSight` or `caustics`?
- How does the water surface level get exposed to shader graphs via `levelGlobal`?
- What must be done when destroying the behaviour to clean up shader graph references?

## Not here
- The base class implementation details: handled by [behaviours/entity-behaviour.md](/behaviours/entity-behaviour.md).
- The structure of serialized data: defined in [interfaces/json-serialized-data.ts](/interfaces/json-serialized-data.ts).
- The implementation of color objects: detailed in [core/color.ts](/core/color.md).
- The mechanism for global shader variable management: found in [shader-graph/shader-globals.ts](/shader-graph/shader-globals.ts).

## How it works
### Updating State
1. `update(elapsed: number)` is called, which increments `this.time` by `elapsed`.
2. `this.publish()` is called to update global shader variables based on the current water level.

### Calculating Surface Height
1. `heightAt(x: number, z: number)` is called, which first calls `this.parent.transform.updateMatrices()`.
2. `this.waves.set(this, this.time)` is called to update the wave state using the current time.
3. `sheetHeightAt(...)` is called using the parent's model matrix, the updated waves, and the coordinates to return the height.

### Checking Underwater Status
1. `isUnder(point: ArrayLike<number>)` calls `this.heightAt(point[0], point[2])` to get the surface height.
2. It returns true if the height is defined and the point's Y coordinate (`point[1]`) is less than the calculated height.

### Publishing Level to Shader Graphs
1. `publish()` checks if `this.levelGlobal` is non-empty.
2. If a previous global name (`this.published`) exists and differs from the new `name` (from `this.levelGlobal.trim()`), `ShaderGlobals.delete(this.published)` is called.
3. `this.published` is set to the new name.
4. If `name` is present and `this.parent` exists, `ShaderGlobals.set(name, this.levelHeight)` is called.

## Changing it
### Adjusting Wave Parameters
1. Modify properties like `waveHeight`, `waveLength`, `waveDirection`, `waveSpeed`, or `choppiness` directly on the `WaterVolumeBehaviour` instance.
2. No other files need modification unless the wave logic itself needs to change (which is external to this file).

### Modifying Underwater Visuals
1. Change the `underwater` (strength), `underwaterSight`, `underwaterSway`, `caustics`, or `sunRays` properties to alter the visual underwater experience.
2. These changes are automatically serialized/deserialized via `toJsonObject`/`fromJson`.

### Changing Shader Graph Exposure
1. Update the `levelGlobal` string property to change the name under which the water level is exposed to shader graphs.
2. Ensure the target shader graph is configured to read the new name.

## Contracts & pitfalls
- The `heightAt` calculation relies on `this.parent.transform.updateMatrices()` being called before querying height.
- The `publish` method assumes that if `this.levelGlobal` is empty, no global variable should be set, and it handles cleanup of previous variables if the name changes.
- Serialization ignores `waves`, `cell`, `time`, and `published` when saving the object state.
- The `isUnder` check relies on the height returned by `heightAt` being non-undefined to confirm water presence.

## Configuration
No configuration.
