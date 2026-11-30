## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| TextureArray | [src/textures/texture-array.ts](/src/textures/texture-array.ts) |

This component implements a `TextureArray` wrapper class designed to manage a WebGL2 `TEXTURE_2D_ARRAY`. It allows storing multiple 2D texture layers (such as terrain color and normal maps) within a single GPU resource, which is efficient for rendering systems that need to sample different data layers using an index provided by the shader. The texture is initialized to support mipmapping, wrapping, and anisotropic filtering if the extension is available.

This class serves as a core resource management utility within the rendering pipeline. It abstracts the complex WebGL texture creation, configuration, and data uploading process, allowing higher-level systems (like a terrain renderer) to interact with the texture array via simple methods like `setLayer` and `bind`, rather than managing raw WebGL context calls.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `TextureArray` | Class | Manages a WebGL2 TEXTURE_2D_ARRAY. Initialized with a WebGL2RenderingContext, size, and number of layers. |
| `setLayer(layer: number, rgba: Uint8Array \| Uint8ClampedArray): void` | Method | Uploads the RGBA data for a specific layer index into the texture array. |
| `generateMipmaps(): void` | Method | Triggers the generation of mipmaps for the entire texture array resource. |
| `bind(unit: number): void` | Method | Activates a specific texture unit and binds the texture array to it for use in rendering. |
| `destroy(): void` | Method | Releases the underlying WebGL texture resource from the GPU. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The constructor sets up the 3D texture storage using `texStorage3D` based on the provided size and layer count. Subsequent methods handle data uploading (`texSubImage3D`), mipmap generation (`generateMipmap`), and binding (`activeTexture`/`bindTexture`). The texture parameters (wrapping, filtering) are configured upon initialization.
- **Side Effects:** Interacts heavily with the WebGL2RenderingContext (`gl`), performing GPU resource creation (`createTexture`), configuration (`texParameteri`, `texParameterf`), and data transfer (`texSubImage3D`, `generateMipmap`).
- **Error Handling:** No explicit exception handling is present in the provided methods. The code relies on the WebGL context to handle errors during texture operations.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** None.
- **Internal:** None.