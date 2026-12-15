# ResourceLoader (`src/core/resources/resource-loader.ts`)

This file defines the interface and default implementation (`DefaultResourceLoader`) for fetching various types of assets (text, images, binary) based on a resource URI.

## Look here to
- Implement custom asset fetching logic (e.g., adding authorization headers or mapping custom URIs).
- Change how text files (like shaders or OBJ meshes) are retrieved from a URI.
- Modify the default image loading mechanism to use a different loading strategy than `new Image()`.
- Understand the contract for how resource URIs are translated into actual loadable URLs.

## Not here
- The main engine loop or resource management logic: handled in [engine.md](/engine.md).
- The definition of the `LoadedImage` structure itself, though it is used here.

## How it works
### DefaultResourceLoader initialization
1. The `DefaultResourceLoader` is constructed, requiring a `resolve` function which converts a resource URI into a loadable URL (which may itself be a Promise).

### Loading Text Content
1. `loadText(uri)` calls `this.resolve(uri)` to get the loadable URL.
2. `fetch()` is called on the resolved URL.
3. If `response.ok` is false, an Error is thrown detailing the HTTP status.
4. If successful, `response.text()` is returned as the content.

### Loading Binary Content
1. `loadBinary(uri)` calls `this.resolve(uri)` to get the loadable URL.
2. `fetch()` is called on the resolved URL.
3. If `response.ok` is false, an Error is thrown detailing the HTTP status.
4. If successful, `response.arrayBuffer()` is returned.

### Loading Images
1. `loadImage(uri)` calls `this.resolve(uri)` to get the loadable URL.
2. A new `Promise` is created.
3. A standard `new Image()` element is created.
4. `image.onload` resolves the promise with the image element.
5. `image.onerror` rejects the promise with an error referencing the original URI.
6. `image.src` is set to the resolved URL, triggering the load.

## Changing it
### Implementing a custom ResourceLoader
1. Define a class that implements the `ResourceLoader` interface.
2. Implement `loadText`, `loadImage`, and optionally `loadBinary` using the desired fetching mechanism (e.g., custom API calls instead of `fetch`).
3. Ensure the custom implementation adheres to the return types: `Promise<string>`, `Promise<LoadedImage>`, and `Promise<ArrayBuffer>`.

### Modifying the URI resolution behavior
1. Update the `UriResolver` function passed into the `DefaultResourceLoader` constructor.
2. Ensure the resolver correctly handles both synchronous string returns and asynchronous `Promise<string>` returns.

## Contracts & pitfalls
- The `DefaultResourceLoader` relies entirely on the provided `resolve` function to return a valid, loadable URL string or Promise.
- `loadText` and `loadBinary` throw an Error if the HTTP response status is not OK, which is the expected failure mode for network issues.
- `loadImage` relies on the browser's `Image` element lifecycle; failure to load results in a rejection, not a status code error.
- The `loadBinary` method is optional (`?`) in the `ResourceLoader` interface; if not implemented, it must be handled by the caller or the implementation must provide a fallback.

## Configuration
No configuration.
