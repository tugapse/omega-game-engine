# Terrain Textures (`src/terrain/terrain-textures.ts`)

This file defines the procedural generation recipes and the function to create concrete `GroundTexture` assets for various terrain types like grass, dirt, and rock.

## Look here to
- How to define or modify the procedural noise functions used for terrain height and color generation?
- What parameters control the visual characteristics (roughness, bumpiness) of a specific `GroundKind`?
- How to generate a `GroundTexture` of a specific `size` using a provided `seed`?
- Where are the definitions for `GroundKind` and the available types of terrain?

## Not here
- The implementation of the noise function itself: handled by `./terrain-noise`.
- The overall terrain generation pipeline: likely orchestrated by `index.ts`.

## How it works
### Generating a Ground Texture
1. The `groundTexture` function is called with a `kind` (e.g., 'grass'), an optional `size`, and a `seed`.
2. It retrieves the specific `Recipe` for the given `kind` from `RECIPES`.
3. A `Noise2D` instance is initialized using the `seed` and the index of the `kind` within `GROUND_KINDS`.
4. A function `f` is created to wrap `noise.get`, allowing it to query noise values based on texture coordinates and a specified cell count (`cells`).
5. A loop iterates over every texel (`x`, `y`) in the target `size` to calculate the height using `recipe.height(f, x / size, y / size)` and stores it in `heights`.
6. Another loop iterates over every texel to calculate the color using `recipe.color(h, f, x / size, y / size)` and simultaneously calculates the normal map using height differences (`dx`, `dy`) and the `recipe.bump` factor.
7. The resulting `GroundTexture` object containing `size`, `albedo`, and `normal` is returned.

## Changing it
### Adjusting the Grass Texture Appearance
1. Locate the `grass` entry within the `RECIPES` object.
2. Modify the `height` function to alter the influence of the noise functions (`f(u, v, 64)` or `f(u, v, 16)`).
3. Adjust the `color` function's mixing weights or base colors to change the hue.
4. Change `roughness` or `bump` to affect the material properties.

### Implementing a New Ground Kind
1. Define a new string literal for the new kind (e.g., 'lava') and add it to `GroundKind` and `GROUND_KINDS`.
2. Create a new entry in the `RECIPES` object for the new kind.
3. Implement the required `height`, `color`, `roughness`, and `bump` functions/values for this new recipe.

## Contracts & pitfalls
- The `size` parameter in `groundTexture` is expected to be a power of two, or at least 64 or more, as implied by the texture generation logic.
- The `albedo` and `normal` arrays are expected to be 4-component RGBA data, where the alpha channel in `albedo` stores height (0-255) and the alpha channel in `normal` stores roughness (0-255).
- The normal calculation relies on sampling neighbors (`at(x+1, y)`, `at(x-1, y)`, etc.) and assumes the texture coordinates wrap correctly via the modulo operator (`% size`).
- The noise seed calculation `seed * 101 + GROUND_KINDS.indexOf(kind) * 7` must remain consistent if the same visual output is required across different calls.

## Configuration
No configuration.
