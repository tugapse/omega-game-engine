# CubemapVersions (`src/textures/cubemap-versions.ts`)

This class maintains a static count of how many times specific cubemap URIs have been registered as changed.

## Look here to
- how to track the change count for a specific cubemap URI
- where to increment the version count for a cubemap file
- what the initial version count for a cubemap URI is

## Not here
- logic for loading or processing cubemap textures
- definitions of cubemap URIs themselves

## How it works
### Getting the current version
1. Call `CubemapVersions.of(uri)` to retrieve the current version count for the given `uri`.
2. If the `uri` is not in the internal `versions` Map, it returns 0 (the default).

### Registering a change
1. Call `CubemapVersions.changed(uri)` to mark a file as changed.
2. This function first calls `CubemapVersions.of(uri)` to get the current count.
3. It then sets the new count in the `versions` Map to the retrieved count plus one.

## Changing it
### Modifying the version tracking mechanism
1. Change the internal storage mechanism from `Map<string, number>` to another structure within `CubemapVersions`.
2. Update `CubemapVersions.of(uri)` to correctly read from the new structure.
3. Update `CubemapVersions.changed(uri)` to correctly write to the new structure.

## Contracts & pitfalls
- The `versions` Map is static and shared across all instances/calls; concurrent modification without external locking is not addressed.
- `CubemapVersions.of(uri)` returns 0 if the URI has never been seen.
- `CubemapVersions.changed(uri)` increments the count by exactly one.

## Configuration
No configuration.
