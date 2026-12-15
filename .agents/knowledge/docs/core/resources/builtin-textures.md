# BuiltinTextures (`src/core/resources/builtin-textures.ts`)

This file defines and provides access to a fixed set of default, embedded texture identifiers and their corresponding base64 data URLs used internally by the engine.

## Look here to
- find the URI identifier for the engine's white texture
- retrieve the base64 data URL for a specific built-in texture URI
- check the default texture URI used when a texture is missing
- see the predefined texture identifiers used across the engine

## Not here
- logic for fetching textures from the host application (this file provides defaults)
- the main engine initialization flow ([engine.md](/engine.md))

## How it works
### Retrieving a Texture URL
1. The function `builtinTextureUrl(uri)` is called with a texture URI string.
2. It performs a direct lookup in the `BUILTIN_URLS` map using the provided `uri` as the key.
3. The corresponding base64 data URL string is returned, or `undefined` if the URI is not found in the map.

## Changing it
### Adding a new default texture
1. Define a new base64 data URL constant (e.g., `NEW_TEXTURE`).
2. Define a new URI constant in `BuiltinTextures` (e.g., `new: 'builtin://new'`).
3. Add an entry mapping the new URI to the data URL in the `BUILTIN_URLS` object.

## Contracts & pitfalls
- The `BuiltinTextures` object defines the canonical URIs that other parts of the engine must use to reference these textures.
- `builtinTextureUrl` returns `undefined` if the input `uri` does not match one of the predefined keys in `BUILTIN_URLS`.
- The data URLs are hardcoded base64 strings and are not loaded dynamically.

## Configuration
No configuration.
