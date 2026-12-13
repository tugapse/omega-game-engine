# ResourceLoader (`core/resources/resource-loader.ts`)

This file defines the contract (`ResourceLoader` interface) for fetching external assets like text, images, and binary data, and provides a default implementation using the browser's `fetch` API.

## Look here to
- How to implement a custom asset fetching mechanism (e.g., adding custom headers).
- Where to configure URI rewriting before loading assets.
- How to load image assets that result in a `LoadedImage` type.
- What the default implementation uses for text and binary loading.

## Not here
- The engine's overall resource management logic: see [engine.md](/engine.md).
- The definition of the `LoadedImage` structure itself, though it is defined here.

## How it works
### Loading Text Resources
1. `loadText(uri)` is called.
2. The `uri` is passed to `this.resolve(uri)` to get a resolvable URL.
3. `fetch` is called with the resolved URL.
4. If `response.ok` is false, an error is thrown detailing the HTTP status.
5. The response body is read as text and returned.

### Loading Binary Resources
1. `loadBinary(uri)` is called.
2. The `uri` is passed to `this.resolve(uri)` to get a resolvable URL.
3. `fetch` is called with the resolved URL.
4. If `response.ok` is false, an error is thrown detailing the HTTP status.
5. The response body is read as an `ArrayBuffer` and returned.

### Loading Image Resources
1. `loadImage(uri)` is called.
2. The `uri` is passed to `this.resolve(uri)` to get a resolvable URL.
3. A new `Image` element is created.
4. `image.onload` resolves the promise with the `image` element.
5. `image.onerror` rejects the promise with an error referencing the original `uri`.
6. `image.src` is set to the resolved URL, initiating the load.

## Changing it
### Swapping the Default Loader
1. Implement the `ResourceLoader` interface, providing custom logic for `loadText`, `loadImage`, and optionally `loadBinary`.
2. Ensure the custom loader adheres to the expected promise rejection behavior on failure.
3. Update the system component that instantiates the loader to use the new implementation instead of `DefaultResourceLoader`.

### Modifying URI Resolution Behavior
1. If you only need to alter how URIs are rewritten without replacing the entire loader, modify the function passed to the `DefaultResourceLoader` constructor (the `resolve` function).
2. Ensure the `resolve` function returns a string or a `Promise<string>` that `fetch` can handle.

## Contracts & pitfalls
- The `DefaultResourceLoader` relies on the provided `resolve` function to successfully return a valid, loadable URL for all URIs.
- `loadImage` relies on the browser's native `Image` element lifecycle; failures are caught by `onerror`.
- `loadText` and `loadBinary` will throw an error if the HTTP response status is not in the 2xx range.
- The `ResourceLoader` interface is designed to be entirely replaceable; simply implementing it is sufficient to override the default behavior.

## Configuration
No configuration.
