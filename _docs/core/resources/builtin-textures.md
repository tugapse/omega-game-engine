## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| BuiltinTextures | [src/core/resources/builtin-textures.ts](/src/core/resources/builtin-textures.ts) |

This component provides a set of predefined, hardcoded texture assets (white, black, normal, missing) embedded directly within the engine's code as Base64 Data URLs. Its primary responsibility is to ensure that these fundamental textures are always available for rendering without requiring any external network fetches from the host application, guaranteeing immediate availability.

This module functions as a core resource provider, specifically handling the mapping between symbolic texture identifiers (like `builtin://white`) and their actual data representations. It serves as a utility layer for the rendering or asset loading systems, allowing other parts of the engine to reliably retrieve texture data using the `builtinTextureUrl` function, which acts as a lookup service against the internal `BUILTIN_URLS` map.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `BuiltinTextures` | Object | An immutable object containing string constants representing the URI keys for built-in textures. |
| `builtinTextureUrl` | Function | Takes a texture URI string and returns the corresponding Base64 Data URL string, or `undefined` if the URI is not recognized. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The component initializes several constant string variables holding Base64 encoded PNG data. It then constructs a lookup map, `BUILTIN_URLS`, pairing the symbolic URIs from `BuiltinTextures` with their corresponding data URLs. The `builtinTextureUrl` function performs a simple dictionary lookup on this map.
- **Side Effects:** None.
- **Error Handling:** The `builtinTextureUrl` function returns `undefined` if the input URI does not exist as a key in the `BUILTIN_URLS` map, serving as the defined fallback mechanism for unknown URIs.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** None.