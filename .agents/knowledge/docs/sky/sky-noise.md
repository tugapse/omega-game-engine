# SkyNoise (`src/sky/sky-noise.ts`)

This file manages the generation and binding of a repeating 3D texture used to define the noise pattern for sky elements like clouds, stars, and the moon.

## Look here to
- How to generate the raw `Uint8Array` data for the noise texture (`SkyNoise.texels`).
- Where to bind the noise texture to the rendering pipeline (`SkyNoise.bind`).
- How to ensure the texture is created only once per WebGL context (`made` WeakMap).
- What the specific texture parameters are for the 3D noise texture (`gl.NEAREST`).

## Not here
- The actual GLSL shader code that consumes this noise texture (`glsl/sky/noise.glsl`).
- The definition of the noise hashing algorithm itself, beyond its implementation in `SkyNoise.hash`.

## How it works
### Creating the Noise Texture
1. `SkyNoise.create(gl)` is called if the texture does not exist for the given `gl` context (checked via `made`).
2. A new `WebGLTexture` is created and stored in `made`.
3. The texture is configured for 3D storage (`gl.TEXTURE_3D`, `SIZE` x `SIZE` x `SIZE`).
4. OpenGL state is temporarily saved (`flip`, `multiply`) to handle potential texture upload issues.
5. `SkyNoise.texels()` is called to generate the required `Uint8Array` data.
6. `gl.texSubImage3D` uploads the data to the texture.
7. OpenGL state is restored.
8. Texture parameters are set to `gl.NEAREST` for filtering.

### Binding the Noise Texture
1. `SkyNoise.bind(gl)` is called to activate the texture.
2. The texture unit is set to `SKY_NOISE_UNIT` (1).
3. The texture is bound to `gl.TEXTURE_3D` using the cached or newly created texture.
4. The texture unit is reset to 0.

## Changing it
### Adjusting Noise Resolution
1. Change the constant `SIZE` at the top of the file.
2. Update the `SIZE` parameter in `gl.texStorage3D` within `SkyNoise.create`.
3. Update the size calculation in `SkyNoise.texels` (`SIZE ** 3 * 4`).

### Changing Texture Filtering
1. Modify the `gl.texParameteri` calls inside `SkyNoise.create` to use a different filter (e.g., `gl.LINEAR`).

## Contracts & pitfalls
- The constant `SIZE` must remain a power of two because the shader wraps the texture using a mask.
- The `made` WeakMap ensures that `SkyNoise.create` is only executed once per `WebGL2RenderingContext` instance.
- The texture upload relies on saving and restoring `gl.UNPACK_FLIP_Y_WEBGL` and `gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL` state; failure to restore these correctly will corrupt subsequent texture uploads.
- The `SkyNoise.hash` function produces a value between 0 and 1 (exclusive of 1), which is then scaled by 256 and floored in `SkyNoise.texels`.

## Configuration
No configuration.
