## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| CubemapTexture | [src/textures/cubemap-texture.ts](/src/textures/cubemap-texture.ts) |

This component is responsible for managing the lifecycle of a cubemap texture within a WebGL environment. It abstracts the complexity of loading six individual face images (or generating a fallback) and compiling them into a single, usable WebGL texture object. Its primary responsibility is to ensure that the texture is correctly loaded, configured, and available for rendering operations.

Architecturally, `CubemapTexture` inherits from [Texture](/src/textures/texture.ts) and acts as a specialized asset resource manager for environment mapping. It integrates loading logic, utilizing `Resources` from [../core/resources/resources](/src/core/resources/resources.ts) to resolve asset URIs, and interacts directly with the `WebGL2RenderingContext` to perform texture creation and binding.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `CubemapTexture` | Class | Manages the loading, creation, and binding of a cubemap texture. |
| `CubemapTexture.createWhiteCubemap` | Static Method | Creates and returns a new `CubemapTexture` instance initialized as a 1x1 white pixel fallback cubemap. |
| `CubemapTexture.setTextureUris` | Method | Sets the array of six URIs required for the cubemap faces. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The class supports two primary loading paths: procedural generation via `createWhiteCubemap` or asynchronous loading via `load()`. If loading from URIs, it iterates through the six provided URIs, uses `Resources.resolveUri` to obtain the final URL, and spawns an `Image` element for each face. Once all images are loaded, `setLoadedImage` triggers `createGLTexture`, which uses `gl.texImage2D` six times to populate the cube map faces before generating mipmaps.
- **Side Effects:** Interacts heavily with the external WebGL context (`gl`), creating and binding textures (`gl.createTexture`, `gl.bindTexture`, `gl.texImage2D`, etc.). It also interacts with the network via the `Image` object when loading from URIs.
- **Error Handling:** Rejects the loading promise if the GL context is missing for a white cubemap, if the URIs array is not exactly six elements long, or if any individual image fails to load or resolve its URI.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `Image` (Browser API), `Uint8Array` (Standard JS).
- **Internal:** [Resources](/src/core/resources/resources.ts), [JsonSerializedData](/src/interfaces.ts), [Texture](/src/textures/texture.ts).