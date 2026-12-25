# BuiltinTextures (`src/core/resources/builtin-textures.ts`)

This file defines and exposes a collection of hardcoded, default texture identifiers and their corresponding base64 data URLs for internal engine use.

## Look here to
- find the URI identifier for the white texture
- check the data URL for the missing texture
- see how to retrieve a base64 data URL from a built-in texture URI
- determine the available built-in sprite texture identifiers

## Not here
- Engine initialization logic: handled in [engine.md](/engine.md).
- How textures are actually rendered: not defined in this file.

## How it works
### Retrieving a texture URL
1. The `BuiltinTextures` object provides symbolic URI identifiers (e.g., `builtin://white`).
2. The `BUILTIN_URLS` map links these symbolic URIs to their raw base64 data URL strings (e.g., `WHITE`).
3. The static method `BuiltinTextureUrls.of(uri)` looks up the provided `uri` in `BUILTIN_URLS` and returns the associated data URL or `undefined` if not found.

## Changing it
### Adding a new built-in texture
1. Define a new constant holding the base64 data URL (e.g., `const NEW_TEXTURE = 'data:image/png;base64,...';`).
2. Add the new texture URI to the `BuiltinTextures` export, mapping it to the new constant.
3. Add an entry to the `BUILTIN_URLS` map, linking the new URI to the new data URL constant.

## Contracts & pitfalls
- The `BuiltinTextures` object defines the canonical URI strings used throughout the engine.
- `BuiltinTextureUrls.of(uri)` returns `undefined` if the input `uri` does not exactly match a key in `BUILTIN_URLS`.
- The base64 data URLs are immutable constants within this file.

## Configuration
No configuration.
