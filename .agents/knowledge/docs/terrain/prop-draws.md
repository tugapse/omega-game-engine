# PropDraws (`src/terrain/prop-draws.ts`)

This file manages the creation, rendering setup, and Level of Detail (LOD) switching for props within the terrain system, handling both standard meshes and impostor representations.

## Look here to
- How to create a new `PropDraw` instance for a prop variant given rendering options.
- Where to set up the material and drawing characteristics (like wind or impostor mode) for a renderer.
- How to generate a `PlantGroup` structure when impostors are enabled for a prop set.
- How to switch the mesh data of an existing `PropDraw` based on camera distance (`setLod`).
- What the `PropLookOptions` interface controls for rendering a prop.

## Not here
- The definition of the underlying mesh data structures: `core/mesh.md` (Mesh, MeshData), `core/packed-mesh.md` (PackedMeshData).
- The specific logic for instanced rendering behavior: `behaviours/renderer/instanced-mesh-renderer-behaviour.md` (InstancedMeshRendererBehaviour).
- The definition of the prop set metadata: `props/prop-set.md` (PropSet).
- The specific shader implementation details: `shaders/lit-shader.md` (LitShader).

## How it works
### Creating a PropDraw instance
1. Call `PropDraws.create(gl, parent, set, variant, data, count, o)` to initialize the draw.
2. A new transient `SceneEntity` is created, parented to the provided `parent`.
3. An `InstancedMeshRendererBehaviour` is instantiated and configured with the mesh data derived from `PropSets.mesh(set, variant, o.lod)`.
4. `PropDraws.dress(gl, r, set, o.wind)` is called to apply material and rendering properties.
5. Shadow casting is set based on `o.shadows` and `set.header.shadows`.
6. Instance data is set via `r.setInstances(data, count)`.
7. The renderer behaviour is added to the entity, and the `PropDraw` structure is returned.

### Dressing a Renderer
1. `PropDraws.dress(gl, r, set, wind)` is called.
2. The renderer is marked as a prop (`r.prop = true`).
3. Alpha cutoff is set from `set.header.alphaCutoff` or defaults to 0.
4. Wind is applied if `set.header.wind` is not 'none' and `wind` is provided.
5. Cull face enabling is determined by `set.header.doubleSided`.
6. A `LitShader` is created using `set.material` and assigned to the renderer.

### Grouping Props with Impostors
1. Call `PropDraws.group(gl, key, set, variant, o)` to build the group structure.
2. The function iterates through LOD levels (`l`) up to `set.header.levels`, collecting `levels` (MeshData) and `distances`.
3. If impostors are enabled (`o.impostors`), an `ImpostorBaker` is generated (`far`).
4. If impostors exist, the final level is replaced by the baker's planes (`planes`).
5. If impostors are present, the returned structure includes an `impostor` object defining the start/end range.
6. The `dress` function returned in the group structure handles switching between standard dressing (`PropDraws.dress`) and impostor dressing (`PropDraws.dressImpostor`) based on the level index.

### Setting LOD
1. Call `PropDraws.setLod(gl, draw, distance)` to update the LOD.
2. The target LOD is determined using `PropSets.lodAt(draw.set.header, distance)`.
3. If the LOD changes, the new mesh is retrieved via `PropSets.mesh(draw.set, draw.variant, lod)`.
4. The draw's `lod` is updated, and the renderer's mesh data is replaced.
5. If the shader has position buffers, `draw.renderer.shader.initBuffers(gl, mesh)` is called to update GPU buffers for the new mesh.

## Changing it
### Adjusting Prop Rendering Options
1. Modify the `PropLookOptions` interface definition in `src/terrain/prop-draws.ts` to add or change options like `wind` or `impostors`.
2. If adding a new option, update the logic within `PropDraws.dress` or `PropDraws.group` to utilize the new setting.
3. Ensure that any dependent systems reading `PropDrawOptions` are updated if the structure changes.

### Changing Impostor Baking Thresholds
1. Modify the constant `IMPOSTOR_CUTOFF` in `src/terrain/prop-draws.ts` to change the cutoff distance for impostor rendering.
2. If changing the behavior of the baker itself, review `props/impostor/impostor-baker.ts` for related configuration.

## Contracts & pitfalls
- The `PropDraws.create` method assumes that `PropSets.mesh` will return a valid mesh data structure for the requested LOD.
- When using impostors, the `PropDraws.group` method relies on `ImpostorBaker.of` successfully generating planes (`far`).
- When calling `PropDraws.setLod`, if the new mesh is retrieved but the shader is not initialized with buffers, the buffer update step (`draw.renderer.shader.initBuffers`) will be skipped, potentially leading to rendering issues if the mesh changes significantly.
- The `PlantGroup` structure returned by `PropDraws.group` dictates the rendering flow; changing its structure requires updating how it is consumed elsewhere.

## Configuration
No configuration.
