# BuiltinTextures (`src/core/resources/builtin-textures.ts`)

This file defines and exposes a set of hardcoded, small PNG data URLs for engine-provided textures, allowing them to be referenced internally without external fetching.

## Look here to
- How do I reference the default white or black texture in a resource request?
- Where are the hardcoded data URLs for the built-in textures stored?
- How can I check if a given texture URI corresponds to a known built-in resource?

## Not here
- Logic for fetching external textures: Handled elsewhere.
- Core engine initialization flow: See [engine.md](/engine.md).

## How it works
### Retrieving a built-in texture URL
1. The function `builtinTextureUrl` accepts a texture URI string as input.
2. It performs a lookup in the `BUILTIN_URLS` map using the provided URI.
3. It returns the corresponding base64 data URL string if found, or `undefined` otherwise.

## Changing it
### Adding a new built-in texture
1. Define a new constant for the texture's base64 data URL (e.g., `const NEW_TEXTURE = 'data:image/png;base64,...';`).
2. Add the new texture identifier to `BuiltinTextures` (e.g., `newTexture: 'builtin://new_texture'`).
3. Add an entry mapping the new URI to the data URL in the `BUILTIN_URLS` object.

## Contracts & pitfalls
- The texture URIs must strictly match the keys defined in `BuiltinTextures`.
- The `builtinTextureUrl` function returns `undefined` for any URI not explicitly defined in `BUILTIN_URLS`.
- The texture data is fixed and cannot be dynamically loaded or modified by this module.

## Configuration
No configuration.
