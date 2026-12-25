# FogSkies (`src/sky/fog-sky.ts`)

This file manages and provides access to the `FogSky` configuration data associated with specific `SceneFog` instances during rendering.

## Look here to
- How to retrieve the `FogSky` data for a given `SceneFog` instance.
- Where to register or update the `FogSky` data for a `SceneFog`.
- What the required structure for `FogSky` data is (sun, tint, night).
- How to check if a `SceneFog` instance is configured to use an external sky color.

## Not here
- The definition or behavior of `SceneFog`: see [core/scene-fog.md](/core/scene-fog.md).
- The definition of `Rgb` color structure: see ./air.md (inline).
- The texture unit layout: see `FOG_SKY_UNITS`.

## How it works
### Retrieving Sky Data
1. Call `FogSkies.of(fog: SceneFog)` with a `SceneFog` instance.
2. Check if `fog.colorFromSky` is truthy. If false, return `null`.
3. If true, attempt to retrieve the associated `FogSky` from the internal `skies` WeakMap using the `fog` instance as the key.
4. If the map lookup fails (returns `undefined`), return `null`.

### Setting Sky Data
1. Call `FogSkies.set(fog: SceneFog, sky: FogSky | null)` with a `SceneFog` instance and a `FogSky` object (or `null`).
2. If `sky` is truthy, store the `sky` object in the `skies` WeakMap keyed by `fog`.
3. If `sky` is `null`, remove any existing entry for that `fog` instance from the `skies` WeakMap.

## Changing it
### Modifying the Sky Data Structure
1. Update the `FogSky` interface in `src/sky/fog-sky.ts` to include new required fields.
2. Update any code that constructs a `FogSky` object to populate the new fields.
3. Ensure any consuming shader logic is updated to handle the new fields.

## Contracts & pitfalls
- The `skies` WeakMap relies on the `SceneFog` object instance remaining stable for lookups; if the instance is replaced, the association is lost.
- `FogSkies.of` returns `null` if `fog.colorFromSky` is false, even if an entry exists in the map.
- The `FogSky` structure requires `sun` to be an `ArrayLike<number>`.

## Configuration
No configuration.
