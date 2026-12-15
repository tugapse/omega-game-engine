# Terrain Textures Generation (`src/terrain/terrain-textures.ts`)

This file is responsible for procedurally generating ground texture assets (albedo and normal maps) for various terrain types using noise functions.

## Look here to
- generate a texture for a specific ground type like 'grass' or 'rock'
- understand how the height map influences the final albedo and normal map values
- modify the procedural generation parameters (like roughness or bumpiness) for a specific `GroundKind`
- change the default texture size or noise seed used during generation

## Not here
- The definition of the underlying noise function: handled by `./terrain-noise`.
- The main application routing logic: handled by [index.md](/index.md).

## How it works
### Generating a Ground Texture
1. Select the `recipe` corresponding to the input `kind` from `RECIPES`.
2. Initialize a `Noise2D` instance using a seed derived from the input `seed` and `kind`.
3. Define a noise wrapper function `f` that calls `noise.get` using the specified `cells` count.
4. Iterate over all pixels (x, y) in the target `size` to calculate the height value using `recipe.height(f, x/size, y/size)` and store it in `heights`.
5. Initialize `albedo` and `normal` buffers.
6. Iterate over all pixels (x, y) again:
    a. Calculate the color using `recipe.color(h, f, x/size, y/size)` where `h` is the height.
    b. Populate the `albedo` buffer using the RGB color and the height value (scaled to 0-255) for alpha.
    c. Calculate the normal vector components (`dx`, `dy`) based on height differences between neighboring pixels, scaled by `k` (derived from `recipe.bump` and `size`).
    d. Populate the `normal` buffer using the calculated vector components and `recipe.roughness` for alpha.
7. Return the final `GroundTexture` object.

## Changing it
### Adjusting Grass Texture Appearance
1. Locate the `grass` entry within the `RECIPES` constant.
2. Modify the `color` function to change the color mixing logic or the base colors used in `mix`.
3. Adjust `roughness` or `bump` values if the surface detail needs to be altered.

### Changing Dirt Height Generation
1. Locate the `dirt` entry within the `RECIPES` constant.
2. Modify the `height` function to change the combination of noise functions (`f(u, v, ...)`) or the constants used in the calculation.
3. If the height profile needs to be globally shifted, modify the constant offset within the `height` function.

## Contracts & pitfalls
- The `size` parameter passed to `groundTexture` must be a power of two and greater than or equal to 64, as required by the `GroundTexture` interface.
- The `albedo` alpha channel must represent height (0-255), and the `normal` alpha channel must represent roughness (0-255).
- The normal calculation relies on sampling neighbors (`at(x+1, y)`, etc.); ensure the texture boundaries are handled correctly by the modulo arithmetic in `at`.
- The noise seed calculation `seed * 101 + GROUND_KINDS.indexOf(kind) * 7` dictates the deterministic nature of the output; changing this relationship will change the texture output for the same inputs.

## Configuration
No configuration.
