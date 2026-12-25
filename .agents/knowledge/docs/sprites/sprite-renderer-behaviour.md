# SpriteRendererBehaviour (`src/sprites/sprite-renderer-behaviour.ts`)

This file defines the `SpriteRendererBehaviour`, which renders a 2D image or sprite sheet within a 2D scene using a specialized shader and mesh.

## Look here to
- How to change the texture loading mechanism for `textureUri`?
- Where is the logic for calculating the sprite's world size (`size`) based on `pixelsPerUnit`?
- How to modify the sprite's appearance based on `pixelArt` or `lit` flags?
- What controls the drawing order using `sortingLayer` and `orderInLayer`?
- How to ensure the mesh geometry updates correctly when the sprite dimensions change?

## Not here
- The base rendering logic for meshes: handled by `MeshRendererBehaviour` ([behaviours/renderer/mesh-renderer-behaviour.md]).
- The definition of the sprite sheet grid structure: handled by `SpriteSheet` (inline).
- The core resource management system: handled by `Resources` ([core/resources/resources.md]).
- The structure of serialized data: defined in `JsonSerializedData` ([interfaces/json-serialized-data.ts]).

## How it works
### Initialization and Setup
1. The `SpriteRendererBehaviour` is instantiated, inheriting from `MeshRendererBehaviour`, and initializes its `mesh` using `SpriteMesh` and sets up the `SpriteShader` with an `UnlitMaterial`.
2. The `sync()` method is called before every `draw()` to ensure the sprite's state matches its visual representation.
3. `sync()` checks if `loadedUri` matches `textureUri`; if not, `loadTexture()` is called.
4. `sync()` checks if the texture is loaded; if so, `applyFilter()` is called to set texture filtering based on `pixelArt`.
5. `sync()` calculates the required mesh key based on `size` and `pivot`; if the key changes, `rebuildMesh()` is called.
6. `sync()` calculates the UV coordinates using `SpriteSheet.frameUv` and applies them to the material's `uvScale` and `uvOffset`.

### Texture Loading Flow
1. `loadTexture()` is triggered if `loadedUri` is different from `textureUri`.
2. If `textureUri` is present, `Resources.for(this._gl).getTexture(uri)` is called asynchronously.
3. Upon successful retrieval, the texture is assigned to `this.material.mainTex`, but only if `this.textureUri` still matches the requested URI (to prevent race condition overwrites).

### Mesh Reconstruction Flow
1. `rebuildMesh()` is triggered when the calculated mesh key changes.
2. It updates `this.meshKey` and creates a new `SpriteMesh` instance based on the current `width`, `height`, and `pivot`.
3. It deletes existing buffers from the shader's buffers and then calls `this.shader.initBuffers()` to set up the new geometry.

## Changing it
### Adjusting Sprite Size Calculation
1. Modify the `size` getter in `SpriteRendererBehaviour`.
2. Adjust the logic to use a different default value for `pixelsPerUnit` if it is zero, or change how `SpriteSheet.frameSize` is called.

### Changing Texture Filtering Behavior
1. Modify the `applyFilter` method in `SpriteRendererBehaviour`.
2. Change the logic that determines `mag` and `min` filters based on `this.pixelArt` to use different `TextureFilterMode` values.

### Implementing a new serialization field
1. Add the new field to the `SPRITE_FIELDS` constant array.
2. Add logic to read and write this new field in both `toJsonObject()` and `fromJson()`.
3. Ensure the field is correctly handled in `toJsonObject()` by accessing `this[key]`.

## Contracts & pitfalls
- The `texture` getter relies on `this.material` being an instance of `SpriteShader` to access `mainTex`.
- `rebuildMesh` assumes `this._initialized` is true and that `this.shader?._shaderProgram` exists before attempting to initialize buffers.
- The `sync()` method relies on the `Texture` object having `isImageLoaded` and `width` properties to calculate `size`.
- `fromJson` requires that if `this.shader` is not a `SpriteShader`, it must be replaced with one initialized with the existing material or a new `UnlitMaterial`.

## Configuration
No configuration.
