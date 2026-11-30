## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| Texture | [src/textures/texture.ts](/src/textures/texture.ts) |

This component provides a comprehensive class, `Texture`, designed to manage the lifecycle of 2D textures within a WebGL rendering environment. Its primary responsibility is to abstract the complex process of loading image data (from URIs or raw buffers) and translating that data into GPU-accessible `WebGLTexture` objects, while also managing texture parameters like filtering and wrapping.

Architecturally, `Texture` acts as a core data model within the engine's resource management system. It extends [JsonSerializable](/core/json-serializable.md) to allow textures to be persisted and loaded from configuration or save states. It heavily relies on the [ResourceLoader](/core/resources/resource-loader.md) for asynchronous asset fetching and interacts directly with the WebGL context provided during instantiation.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `TextureTarget` | Enum | Enumeration defining standard WebGL texture targets (e.g., `TEXTURE_2D`). |
| `TextureFilterMode` | Enum | Enumeration defining texture filtering modes (e.g., `LINEAR`, `NEAREST_MIPMAP_LINEAR`). |
| `TextureWrapMode` | Enum | Enumeration defining texture wrapping modes (e.g., `REPEAT`, `CLAMP_TO_EDGE`). |
| `TextureParameter` | Enum | Enumeration mapping to WebGL texture parameters (e.g., `MIN_FILTER`, `WRAP_S`). |
| `Texture` | Class | Manages the loading, creation, and binding of 2D textures for WebGL. |
| `Texture.createDepthTexture` | Static Method | Creates a new `Texture` instance specifically configured for depth information (e.g., shadow maps). |
| `Texture.create` | Static Method | Creates and returns a new `Texture` instance initialized with specified color and dimensions. |
| `Texture.load` | Method | Initiates the asynchronous loading of an image from `textureUri` and creates the corresponding WebGL texture. |
| `Texture.setTextureParameters` | Method | Applies the current `minFilter`, `magFilter`, `wrapS`, and `wrapT` settings to the bound texture on the GPU. |
| `Texture.setMinFilter` | Method | Sets the minification filter for the texture and triggers a parameter update. |
| `Texture.setMagFilter` | Method | Sets the magnification filter for the texture and triggers a parameter update. |
| `Texture.setWrapS` | Method | Sets the texture wrapping mode for the S axis and triggers a parameter update. |
| `Texture.setWrapT` | Method | Sets the texture wrapping mode for the T axis and triggers a parameter update. |
| `Texture.setPixels` | Method | Uploads a sub-region of pixel data (`TexImageSource` or `ArrayBufferView`) to the texture on the GPU. |
| `Texture.getPixels` | Method | Reads the pixel data from the texture back to the CPU as a `Uint8Array`, requiring temporary FBO setup. |
| `Texture.bind` | Method | Binds the internal `WebGLTexture` to the `TEXTURE_2D` target. |
| `Texture.unBind` | Method | Unbinds the texture from the `TEXTURE_2D` target. |
| `Texture.glTexture` | Getter | Provides read-only access to the underlying `WebGLTexture` object. |
| `Texture.isImageLoaded` | Getter | Returns true if the image data has been successfully loaded into the `HTMLImageElement`. |
| `Texture.width` | Getter | Returns the width of the texture in pixels. |
| `Texture.height` | Getter | Returns the height of the texture in pixels. |
| `Texture.destroy` | Method | Releases the associated `WebGLTexture` from GPU memory and cleans up internal references. |
| `Texture.toJsonObject` | Method | Serializes the texture's state (URI, parameters) into a `JsonSerializedData` object. |
| `Texture.fromJson` | Method | Populates the texture object's state from a provided `JsonSerializedData` object. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `Texture` class manages state transitions from unloaded to loaded. Loading is handled asynchronously via `loader.loadImage()`, which resolves to an `HTMLImageElement`. Upon successful loading, `createGLTexture` is called to generate the `WebGLTexture` using `gl.texImage2D`. Parameter setting (`setTextureParameters`) applies filtering and wrapping modes to the GPU state. The `getPixels` method implements a read-back operation by temporarily creating and binding a Framebuffer Object (FBO) to read data from the texture.
- **Side Effects:** Interacts heavily with the WebGL context (`gl`), performing GPU state mutations (binding, setting parameters, uploading data via `texImage2D`, `texSubImage2D`, `readPixels`). It also interacts with the `Resources` system via `Resources.forgetTexture(this)` during destruction.
- **Error Handling:** The `load()` method explicitly handles failures during image loading by rejecting the promise and logging errors. `createDepthTexture` includes a check for `gl.createTexture()` failure, logging an error and returning a partially initialized texture.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `WebGL2RenderingContext`, `HTMLImageElement`, `Uint8Array`, `ArrayBufferView`, `Promise`.
- **Internal:** [Resources](/core/resources/resources.md), [JsonSerializable](/core/json-serializable.md), [LoadedImage](/core/resources/resource-loader.md), [ResourceLoader](/core/resources/resource-loader.md), [JsonSerializedData](/interfaces/json-serialized-data.md).