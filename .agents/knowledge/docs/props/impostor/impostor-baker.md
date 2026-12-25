# ImpostorBaker (`src/props/impostor/impostor-baker.ts`)

This file manages the creation and storage of `PropImpostor` assets, which are pre-rendered texture atlases used to represent complex 3D props when viewed from a distance.

## Look here to
- determine if a prop requires an impostor baked asset
- understand the process of generating the color and normal texture atlases for a prop
- find the constants governing impostor atlas size and quality (e.g., `IMPOSTOR_VIEWS`, `CELL`)
- see how the final `PropImpostor` structure is constructed from baked data
- check the conditions under which `ImpostorBaker.bake` returns `null`

## Not here
- The definition of a prop's LOD structure: found in `../prop-set`.
- The specific shader code used for baking: found in `shaders/shader-sources.ts`.
- The implementation details of the `LitMaterial`: found in `materials/lit-material.ts`.
- The GPU texture creation utilities: found in `textures/texture.ts`.

## How it works
### Prop Impostor Retrieval Flow
1. `ImpostorBaker.of(gl, set)` is called to retrieve the impostor for a given `PropSet`.
2. It first checks if `set.impostor` is already defined; if so, it returns it immediately.
3. If not present, it calls `ImpostorBaker.bake(gl, set)` to generate it.
4. If `bake` succeeds, the resulting `PropImpostor` is stored in `set.impostor` and returned.
5. If `bake` fails (throws an error), a warning is logged, and `set.impostor` is set to `null` before returning.

### Baking the Impostor Flow
1. `ImpostorBaker.bake(gl, set)` checks if the prop has sufficient LOD levels and if the coarsest LOD has at least `MIN_TRIANGLES`. If not, it returns `null`.
2. It initializes a `GlStateGuard` to ensure rendering state is restored.
3. It calls `ImpostorBaker.photograph(gl, set)` to generate the texture atlases. If `photograph` returns `null`, `bake` returns `null`.
4. A `LitMaterial` is instantiated, configured using `set.material` properties, and its textures are set using the results from `photograph`.
5. The meshes for all LODs are generated using `ImpostorPlanes.mesh` and `ImpostorPlanes.frame`.
6. The final `PropImpostor` object containing `start`, `end`, `meshes`, and `material` is returned.

### Photograph Generation Flow
1. `ImpostorBaker.photograph(gl, set)` sets up necessary WebGL resources: depth/framebuffers, and two `FullscreenProgram` instances (`bake` and `resolve`).
2. It iterates through each LOD row (`row < rows`).
3. For each row, it binds the mesh data (`vertices`, `indices`) and calls `ImpostorBaker.point` to set up vertex attributes for the `bake` program.
4. It iterates through each view (`view < IMPOSTOR_VIEWS`).
5. Inside the view loop, `ImpostorBaker.take` renders the prop into the camera's framebuffer using the `bake` program.
6. Then, it iterates through the two photo textures (`photo.forEach`). For each texture, it renders the result into the atlas texture using the `resolve` program, setting the correct viewport and uniform levels.
7. After all rows and views are processed, mipmaps are generated for the atlas textures.
8. Resources are cleaned up, and the atlas textures are returned if the initial framebuffer check was successful.

## Changing it
### Adjusting Impostor Quality and Size
1. Modify `CELL` or `OVERSIZE` constants to change the resolution of individual photographs within the atlas.
2. Adjust `IMPOSTOR_VIEWS` if the number of required viewing angles needs to change.
3. If the number of mip levels needs adjustment, modify `LAST_MIP`.
4. Ensure that any dependent rendering logic relying on the atlas dimensions is updated.

### Changing LOD Mesh Requirements
1. Modify `MIN_TRIANGLES` to change the minimum complexity required for a prop to generate an impostor.
2. If the distance fade behavior needs modification, adjust the `FADE` constant.
3. If the initial distance threshold needs changing, modify the logic that determines `start` in `ImpostorBaker.bake`.

## Contracts & pitfalls
- The `PropSet` must contain valid LOD data (`set.lods`) for `ImpostorBaker.bake` to proceed; otherwise, it returns `null`.
- The `ImpostorBaker.photograph` relies on the success of `gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE` to return valid textures; failure results in `null`.
- The `ImpostorBaker.take` assumes `set.header.alphaCutoff` exists or defaults to 0, which is used in the `bake` program uniforms.
- The `ImpostorBaker.point` assumes the mesh layout (`mesh.layout`) contains the expected attribute names (`a_position`, `a_normal`, etc.) and that the stride (`l.floats * 4`) is correct for the data format.

## Configuration
No configuration.
