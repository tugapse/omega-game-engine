# GroundTextures (`src/terrain/terrain-textures.ts`)

This file defines the structures and logic for procedurally generating ground texture assets (albedo and normal maps) based on different terrain types using noise functions.

## Look here to
- How do I generate a texture for a specific ground type like 'rock' or 'snow'?
- Where are the specific procedural generation parameters (recipes) for each `GroundKind` defined?
- How can I modify the noise inputs or blending logic within the `GroundTextures.create` flow?
- What are the constraints on the `size` parameter when calling `GroundTextures.create`?

## Not here
- The definition of the underlying noise function: provided by `./terrain-noise`.
- The implementation of smoothing functions: provided by `../core/smooth.ts` ([core/smooth.md](/core/smooth.md)).
- The overall terrain system routing: managed by `index.ts` ([index.md](/index.md)).

## How it works
### Generating a Ground Texture
1. Call `GroundTextures.create(kind, size, seed)` to start generation.
2. Retrieve the specific `Recipe` for the given `kind` from `RECIPES`.
3. Initialize a `Noise2D` instance using a derived seed.
4. Calculate the `heights` array by iterating over all texels and calling `recipe.height(f, x / size, y / size)` for each point.
5. Initialize `albedo` and `normal` buffers.
6. Iterate over all texels (x, y):
    a. Calculate the base color `c` using `recipe.color(h, f, x / size, y / size)`.
    b. Populate the `albedo` buffer using the R, G, B components of `c` and setting the alpha channel to the height `h`.
    c. Calculate the tangent-space normal vector components (dx, dy) by sampling heights at neighboring points, scaling by `recipe.bump * (size / 256)`.
    d. Populate the `normal` buffer using the calculated vector components and setting the alpha channel to `recipe.roughness`.
7. Return the resulting `GroundTexture` object.

### Mixing Colors
1. Call `GroundTextures.mix(a, b, t)` to linearly interpolate between two RGB colors `a` and `b` using factor `t`.

## Changing it
### Adjusting the 'grass' texture appearance
1. Modify the `height` function within the `grass` entry in `RECIPES` to change how noise inputs are combined.
2. Modify the `color` function within the `grass` entry in `RECIPES` to change the color blending logic or base colors used.
3. Ensure the `roughness` and `bump` values in the `grass` entry are set to the desired constants.

### Changing the default texture size
1. Update the default value for `size` in the signature of `GroundTextures.create` from `256` to the new desired power-of-two value.
2. Verify that all internal calculations relying on `size / 256` (e.g., in normal calculation) are adjusted if the default size changes significantly.

## Contracts & pitfalls
- The `size` parameter passed to `GroundTextures.create` must be a power of two and must be 64 or greater.
- The `albedo` alpha channel stores height (0-255), and the `normal` alpha channel stores roughness (0-255).
- The normal calculation relies on sampling heights at `x+1, x-1, y+1, y-1` using the `at` helper, which wraps coordinates using modulo arithmetic.
- The `RECIPES` map defines the entire procedural behavior; changing a recipe requires understanding how `height` and `color` interact with the noise function wrapper `f`.

## Configuration
No configuration.
