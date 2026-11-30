## 1. Overview & Purpose
| Component | Source File |
| :--- | :--- |
| **ResourceLoader** | [core/resources/resource-loader.ts](/core/resources/resource-loader.ts) |

This component defines the contracts and implementations necessary for loading external assets required by the engine, such as textures, shaders, and 3D models. It abstracts the underlying mechanism of fetching data, allowing the core engine logic to remain decoupled from specific I/O implementations (like `fetch` or file system access).

It serves as a critical service layer within the application architecture, responsible for bridging the gap between abstract resource identifiers (URIs) and the actual data required by rendering or simulation systems. Custom implementations of [ResourceLoader](/core/resources/resource-loader.ts) can be injected to handle specialized loading scenarios, such as network authentication or custom asset mapping.

## 2. Public API & Interfaces
| Entity | Type | Description |
| :--- | :--- | :--- |
| `LoadedImage` | Type | Represents an image asset ready for GPU upload, containing its width and height. |
| `ResourceLoader` | Interface | Defines the contract for loading various resource types: text, images, and optional binary data. |
| `UriResolver` | Type | A function signature used to transform a raw URI string into a resolvable URL or a promise resolving to one. |
| `DefaultResourceLoader` | Class | A concrete implementation of `ResourceLoader` that uses the global `fetch` API and an injected `UriResolver` to perform loading operations. |
| `DefaultResourceLoader.loadText(uri: string)` | Method | Fetches text content from a URI, resolving to the content string upon success. |
| `DefaultResourceLoader.loadBinary(uri: string)` | Method | Fetches binary data from a URI, resolving to an `ArrayBuffer`. |
| `DefaultResourceLoader.loadImage(uri: string)` | Method | Fetches an image from a URI, loading it into an `Image` object and resolving to a `LoadedImage`. |

## 3. Implementation Details & Side Effects
- **Core Logic:** The `DefaultResourceLoader` relies on an injected `resolve` function to convert the input URI into a fetchable URL. For text and binary loading, it uses `fetch` and checks the `response.ok` status before returning the content. Image loading is handled asynchronously by creating a native `Image` element and attaching `onload`/`onerror` handlers to resolve or reject the promise.
- **Side Effects:** Interacts with the network via the global `fetch` API.
- **Error Handling:** `loadText` and `loadBinary` throw an `Error` if the HTTP response status is not OK. `loadImage` rejects the promise if the `onerror` event fires on the `Image` element.

## 4. Dependencies & Configuration
**Environment & Configuration:**
No environment variables or external configurations required.

**Module Dependencies:**
- **Standard/External:** `fetch` (Global API)
- **Internal:** None