# Changelog

## 10.1.0 (2026-12-30)

### Added

- Shader graph: `{ kind: 'hdr' }` in `GraphPropertyControl` for HDR colour properties with intensity.
- Playground: a dissolve with a glowing edge and bloom, in the shader graph scene.

## 10.0.0 (2026-12-30)

### Changed

- Terrains are saved much smaller: what is painted on them (layers, plants and their kinds) is written without its repeats, 5.6 MB as 0.7 MB in a painted world of 16 chunks. Scenes saved before open as they did; engines before this one do not read the new ones.
- **Breaking**: a mesh on the GPU belongs to its renderer (`RendererBehaviour.gpuMesh`, a `GpuMesh`), no longer to its shader. `Shader.buffers`, `indexType`, `initBuffers`, `bindBuffers`, `bindVertexArray`, `unbindVertexArray`, `sharedBuffersOf`, `drawBatch`, `bindSkinAttributes`, `setBuffer` and `setIndices` are gone: use `gpuMesh.buffers`, `fill`, `bind` and `unbind`. Renderers of the same kind can share a shader, each with its own mesh.
- **Breaking**: one shader serves renderers of every kind. What depends on the renderer (`SKINNED`, `INSTANCED`, `ALPHA_CUT`, `WIND`…) is no longer added to `Shader.defines`: each renderer asks for its `variant` (a `ShaderVariant`), and the shader has a program for each one, compiled the first time it is asked for. `Shader.initialize(variant)`, `select(variant)`, `isReady(variant)`; `ShadowShader.begin` takes the variant first.
- **Breaking**: `Shader._shaderProgram` is `shaderProgram`, to read only. A subclass gets ready in `prepare()` instead of overriding `initialize()`. `Shader.SHADER_FUNCTIONS`, `preFetchFunctionsGlsl` and `withDefines` are `ShaderCode.includes`, `prefetch` and `withDefines`.
- **Breaking**: `TextBehaviour` and `UiCanvas` have no mesh, shader or drawing settings: they are `DrawableBehaviour`s, the new base of `RendererBehaviour` with what the pipeline asks of anything it draws. `TextBehaviour.box` is the rectangle a text takes.
- **Breaking**: `drawPoint`, `drawLine`, `setRenderTarget`, `clearRenderTarget`, `startPass` and `endPass` left the renderers: `DrawTools` draws points and lines with a renderer's shader, and `OffscreenPass` draws into a texture.
- **Breaking**: `enableDephTest`, `dephMode`, `writeToDephBuffer` and `DephFunction` are spelt `enableDepthTest`, `depthMode`, `writeToDepthBuffer` and `DepthFunction`. Scenes, prefabs and animations saved with the old names open as before.
- Fog, cloud shadows, received shadows and reflection probes reach any shader that has their uniforms, not only those made from `LitShader` (`SceneUniforms`).
- The wind, the darker foot, the fade and the other parts of an `InstancedMeshRendererBehaviour` may change after it started.

- New grass (`TerrainGrassBehaviour`) starts with the Meadow kind and 8 tufts a square metre, and the grass presets have thin blades. Grass saved in scenes keeps its kinds, density and shape. `EngineQuality`'s grass densities went up to match.
- The generated grounds are drawn as they are seen from above: blades of grass, stones one by one on gravel, clods and pebbles on dirt, broken beds on rock, ripples and grains on sand. Steep ground shows its relief too: the normal maps are seen from the sides, as the colours were.

- Faster frames, most of all with a terrain:
  - Grass blades of all the tiles in sight are drawn together, one draw for each mesh and look (`BladeBatches`), not one for each tile.
  - A terrain blends the three strongest layers of each pixel and reads only those, not all eight.
  - Soft shadows take 5 reads where they agree, well in the light or in the shade, and 16 only at the edges.
  - Clouds with a volume are drawn over twice as many frames.
  - The species of a terrain's trees are worked out only when they change, and clouds no longer ask the GPU for its state.
  - Fog, cloud shadows and the view reach each program once in a view, not once for each thing drawn; a draw takes up its program once.
  - `engine.render(background)` takes the background's colour. Without it each frame asks the GPU for that of `gl.clearColor` and waits: twice as many frames a second without the question on an RTX 4060.
- Fog in the sky's colour: the glow of a low sun stays around it. It ran down the ground below the sun to the camera's feet, as on polished floor. Seen from above, the fog has one colour under the camera and no fan of them.
- With FXAA, a picture smaller than the screen (`renderScale`, dynamic resolution) is sharpened as it is stretched.

### Added

- Depth of terrain layers: `TerrainLayer.depth` (m) draws the ground near the camera with parallax, so cobbles and stones stand out and hide each other. Layers made with `TerrainLayers.make` start with the depth of their ground; saved ones stay flat until they are given one. `TerrainMaterial.parallax` and `EngineQuality.host.parallax` turn it off, as Low and Medium do.
- Own light of lit materials: `emissiveColor` and `emissiveStrength`, for flames and lit windows. glTF files bring theirs (`emissiveFactor`, `KHR_materials_emissive_strength`).
- Point and spot lights cost next to nothing where they do not reach.
- Rocks and stones from props that tell their size (`PropBinHeader.metres`) are that big on a terrain, whatever the size of the outcrop: a boulder as tall as a person or a cliff. They sit on the lowest ground under them and do not stand inside each other. Props baked without it are sized as before.
- Collision `hull` in a baked prop's header: the convex hull of its simplest mesh (`PropHull`). The rocks of outcrops collide near the camera (`TerrainOutcropsBehaviour.colliderReach`, 40 m).
- Rocks are meshes at any distance, never crossed planes with pictures of them as trees are: on a wall those were seen from the side. `TerrainOutcropsBehaviour.impostors` is gone.
- Two more generated grounds, `forest` (fallen leaves and needles) and `cobble`.
- One tree, grass or rock can be painted by itself: `paintPlantsAt` takes the `mark` of an entry or of a kind of grass, and only that one grows there, whatever the ground is (`PaintedKinds`, `TerrainChunkData.plantKinds`). An entry with `weight` 0 grows only where it is painted. A library holds up to 16 entries.
- Grass that covers its ground: `GrassKind.blade` is a blade's width in metres. Such kinds have three levels of detail (many tufts in front of the camera, fewer and wider blades further away), stand on the slope, take the ground's colour at their foot, differ in height and tone over some metres, glow against the sun and shrink away at the edge of the grass.
- `GrassKind.layers`: the terrain layers a kind of grass grows on, in place of the grass's own, for a low lawn on one and a meadow on another. `GrassKind.dry`: how many of its blades are dry. New kind Lawn.
- Grass props that say how tall they are (`PropBinHeader.metres`) are drawn as the terrain's own blades: at that height, with their levels of detail over the grass's radius, on the slope and in the colour of their ground. `PropBinHeader.tint` is their average colour, which the short grass around them takes. Props baked before are drawn as they were.
- `TerrainGrassBehaviour.carpet` and `carpetRadius`: short grass that fills the ground between the tufts near the camera.
- `TerrainVegetationBehaviour.grown`: the species of the trees that grew, with their heights, crowns and trunks, also when they are props; `whenLoaded()` waits for those props.
- `TerrainMaterial.groundColor(layer)`: the average colour of a layer's ground.
- Behaviours draw gizmos in the editor's Scene view: `onDrawGizmos(gizmos)` always, `onDrawGizmosSelected(gizmos)` while the entity or one it is inside of is selected. `GizmoHelper` has a colour, a matrix, lines, rays, arrows, circles, boxes, spheres, capsules, meshes, frustums and labels; `GizmoRenderer` draws them over a scene, faint where something hides them. A game never calls them.
- Renderers: `sortOrder` (when it is drawn among the transparent ones), `writeColor` (off, only its depth is drawn: a depth prepass, or an unseen thing that hides others) and `depthOffsetFactor` / `depthOffsetUnits` (`polygonOffset`). They are saved and shown in the inspector, so effects made of several layers need no renderer of their own.
- `TerrainMaterial.guide` shows a grid with a line each metre and the metres written (`MeasureGrid`) in place of a terrain's layers, for editors. It is not saved.
- Textures of baked props with cut-out leaves have mipmaps that keep the leaves and their colour (`AlphaCoverage`): thin ones no longer vanish or darken with distance. Sunlight goes on round such leaves to their far side.
- `PropBinHeader.metres`: a baked tree tells how tall it is at size 1; those that do not are 9 m, as before.
- `PropRendererBehaviour`: one baked prop (`.prop.bin`) at an entity, away from any terrain, with its levels of detail, its wind and its shadow. A scene or prefab saves only the file it draws.
- `Resources.reloadProp(uri)`: reads a baked prop's file again after it changed; terrains and entities that draw it show the new one.
- `RendererBehaviour.serializesShader`: off for a renderer whose shader and material are not saved with the scene.
- Baked props whose textures repeat past their top and bottom (`repeatsUp` in the header), as the bark of the editor's trees does.

### Performance

- Trees take their level of detail in smaller groups (12 m, not 32), so far fewer are drawn with their finest mesh, and with an impostor their shadows use the next mesh, not the finest: about half the triangles in a wood of detailed trees.
- A prop whose first level of detail starts nearer than 30 m is drawn with its coarser meshes before its impostor, which now starts where the last level would (30 m at most, or where the first one does if later). It used to take the place of all of them.

### Fixed

- Clouds of an atmosphere are drawn right on NVIDIA GPUs, where they were smeared into streaks: the driver read the two halves of a hash in `cloud-map.frag` wrong.
- The behaviours of a scene's main camera ran twice a frame in a game, so a camera's script moved at twice its speed.
- Outcrops lie along the hillside, as they were meant to: they ran down it, with their narrow side out of the slope.
- Rocks of a terrain's library appear as soon as their props load: the ground made before that stayed without them.
- Steep ground of terrains keeps the texture it has from its sides at any distance: past the detail distance it was drawn from above, in streaks.
- Outcrops: rocks with a size of their own stand one over another on a wall, and all of an outcrop is of the kind painted where it is.
- Textures of glTF models repeat, or do what the file says, instead of being mirrored, which lit the relief of every other tile from the wrong side. Import a model again for it.
- Renderers free their buffers when they are destroyed or get another mesh.
- Destroying a `LitShader` destroyed the textures of its material, also those that others were drawing with, such as the built-in white.
- A shader that does not compile after a change goes on drawing with the program it had.
- Meshes of lines and points (`drawPrimitiveType`): starting one whose indices were not a multiple of three threw an error, as its tangents, and its normals when it had none, were worked out as if it were made of triangles. They cast no shadow now (it was drawn as triangles), are saved as what they are, and `trianglesDrawn` counts lines and points (`Primitives`, `RendererBehaviour.hasShadow`).

## 9.13.1 (2026-12-29)

### Changed

- The README, which npm shows, tells of what came since 9.8: particles, post-processing, glTF, cubemap files, actions of input, Switch controllers and loading screens, with links to the playground and the editor.
- The API reference, the knowledge of the code and its viewer are those of this version. The engine's code is that of 9.13.0.

## 9.13.0 (2026-12-28)

### Added

- Shader graphs: a whole vertex stage. It may set the normal and the tangent as well as the offset, work the normals out from the moved surface (`vertex.autoNormals`), and hand values to the pixels.
- Shader graphs cast the shadow of what they draw: a mesh whose vertices a graph moves has its shadow moved too (`Shader.shadowShader`, `GraphShadowShader`). While it moves with time its shadow views are drawn again every frame.
- Shader graphs read vertex colours, a second uv, the object's own space, and vertex and instance numbers (`CompiledShaderGraph.inputs`).
- `MeshData.colors` and `MeshData.uvs2`, read from glTF (`COLOR_0`, `TEXCOORD_1`).
- **Cubemap files** (`.cubemap`): six images, each on a named side of the world: front -Z, right +X, back +Z, left -X, top +Y, bottom -Y (`CUBEMAP_SIDES`, `CubemapFile`). Each image shows the right way round from inside the cube. Shader graphs read them (properties of type `cubemap`, `GraphMaterial.cubemaps`), and `SkyboxMaterial.panorama` takes one as the picture of the sky. `Resources.for(gl).getCubemapFile(uri)`, `Resources.reloadCubemap(uri)`.
- `GraphProperty.control`: a number shown as a switch or a slider.

## 9.12.1 (2026-12-28)

### Fixed

- `CameraOrbitBehaviour`: horizontal pan now drags the viewed object in the same direction as the mouse cursor instead of inverted.

## 9.12.0 (2026-12-28)

### Added

- **Loading screens**: a scene shown while another gets ready. The host names it (`SceneHost.loadingScreen`), and `Scenes.load` shows it, prepares the new scene behind it (files, shaders, terrain, plants, reflections, the characters of its texts, the first draw) and changes when that can be seen whole. `Scenes.load(name, { loadingScreen: false })` goes without it, or names another. Starting the same scene again goes without it, unless asked. `Scenes.progress` and `Scenes.loading` say how far it is and what is loading.
- `LoadingProgressBehaviour`: shows the progress on the bar, text or image beside it.
- `EntityBehaviour.prepareToShow()`: a script does its slow work behind the loading screen, a step at a time.
- `SceneReadiness`, `LoadingWork` and `ProgramQueue` (shader programs linked one a frame while a loading screen is up).

### Fixed

- Firefox waited for the graphics card in every frame that redrew shadows (`getParameter(CULL_FACE_MODE)`).
- A scene's textures are asked for all at once, no longer one after the other.

## 9.11.0 (2026-12-28)

### Added

- **glTF 2.0 / GLB parser** (`src/parsers/gltf/`): `GltfParser` and `GltfReader`, registered in `ResourceManager.models`. Reads `.glb` binary containers and `.gltf` JSON files (hierarchy, static and skinned meshes, multi-primitive meshes, PBR materials, embedded/data-URI/external images, skins, and keyframe animations).
- **Packed metallic-roughness maps**: `LitMaterial.metallicRoughnessTex` (glTF green = roughness, blue = metallic) and `u_metallicRoughnessPacked` in `LitShader` / `light.frag`, plus PBR material fields (`roughness`, `metallic`, `roughnessTex`, `metallicRoughness`, `ao`, `alphaCutoff`, `doubleSided`) propagated through `ModelMaterial` and `ModelInstantiator`.
- **Flat shading normals**: `MeshData.calculateNormals(flat = false)` and `MeshData.flatShading` to compute crisp per-face normals instead of smooth averaged normals (smooth remains the default).
- **Orbit camera**: `CameraOrbitBehaviour` (`src/behaviours/camera-orbit-behaviour.ts`) with left-drag orbit, right/middle-drag pan, scroll zoom, damping, optional turntable auto-rotation, and `frameBounds()`.

## 9.10.2 (2026-12-28)

### Fixed

- Scenes and models held up the page while they started, in Firefox for half a minute or more: every object linked a shader program of its own, however many had the same one. The engine's own shaders (`LitShader`, `UnlitShader`, `SpriteShader` and those of the particles), when not changed, now share one program per variant, and so do the shadow passes of a context. A uniform that a shader never sets is still zero for it, whatever others set. Shaders of your own, and classes made from the engine's, are as before: `shareProgram` shares theirs.

## 9.10.1 (2026-12-27)

### Changed

- The playground works on phones: the scenes and the controls are sheets that open from the bottom, and two fingers move and zoom.

## 9.10.0 (2026-12-27)

### Added

- **Post-processing** (`src/post-processing/`): `PostProcessVolume`, for the whole scene or for the cameras in its entity's box, with priority, weight and a distance to blend over. Its effects: `occlusion` (contact shadows in corners and where things touch, not in the fog), `depthOfField`, `autoExposure` (an eye that gets used to the light, all on the GPU), `colorTable` (colours from an image: a strip as Unity's or Unreal's, or squares in rows), `bloom`, `grading` (exposure, temperature, tint, saturation, contrast, and shadows, midtones and highlights), `vignette`, `aberration` and `grain`. Scenes without a volume are drawn exactly as before.
- **Particles** (`src/particles/`): `ParticleSystemBehaviour`, for smoke, fire, sparks, rain or coins. Each particle is an image that faces the camera (over what is behind it, or adding light) or a **3D model** with any material, lit and with a shadow. Values that are constant, by chance or along a curve; births by time, by distance and in bursts; seven shapes; gravity, push and drag; size and colour along the life. The same seed gives the same particles at any frame rate. From scripts: `play`, `pause`, `stop`, `restart`, `seek`, `emit`, `count`, `isAlive`, `onFinished`.
- How particles look: images that face the way they go and grow with their speed (`facing`, `stretch`), lie flat on the ground or stay upright; the pictures of a sheet along the life, so many a second or by chance, blending into each other (`frames`); `lit` by the scene's lights and shadows; under its fog (`foggy`); fading into what is behind them, in place of being cut by it (`softness`); and which are over which (`sorting`). Models can point the way they go (`followsMotion`) and be several meshes by chance (`variants`). A wind that turns from place to place (`noise`).
- Particles that bounce (`collision`), on a level floor or on the scene's colliders, with friction, wear and a limit of rays a step; that leave a ribbon behind them (`trails`), which fades by itself when they die; and that make others (`subEmitters`) when they are born, die or bounce, or all along their life, in a system of an entity under theirs. `ParticleEmitOptions` gains `origin`, `push` and `tint`.
- `RendererBehaviour.hasOverlay` and `drawOverlay`: an opaque renderer that also draws something transparent, in its turn. `PhysicsWorld.raycast` can pass through sensors (`sensors`).
- `EngineQuality.particleDensity` and `softParticles`, also in the quality profiles: fewer particles, and without the fading, for weaker devices.
- `FULL_INSTANCES`: instances with any turn, three scales and a colour, for the lit, unlit and shader graph materials (`INSTANCED_FULL`) and their shadows. `RendererBehaviour.instancing` may name its layout, and `RendererBehaviour.drawMatrix` says where what it draws is.
- Terrain, for editors: `TerrainHistory.onRecorded`, `cancelStroke` (gives up a stroke, with nothing to redo), `keepRelief` (a stroke undoes the relief too), `replaceGrid`, `TerrainGrid.put` and `takeOver` (a terrain made anew goes on with the strokes of the one it was).
- `npm run bench:particles`: 10 000 images, plain, with every look on and bouncing, 1 000 trails and 2 000 models.
- `RenderPipelineSettings.antiAliasing` (`AntiAliasing.Fxaa`, or `AntiAliasing.Msaa` with four samples of each edge): smooth edges. Off unless a scene sets it.
- `RenderTargetOptions.samples`, with `RenderTarget.resolve` and `bindColor`; `RenderContext.afterSolid`, between what is solid and what is transparent.
- `RenderPipelineSettings.postEffects` (`PostQuality`), also in the quality presets and, with `antiAliasing`, in `QualityOverrides`: Low and Medium draw bloom from a smaller picture and contact shadows and depth of field with fewer samples, without aberration or grain.
- `Camera.postProcessing`: off for a camera that draws a map or a mirror to a texture.

### Changed

- Up to 10 spot lights with a shadow per frame, in place of 4 (`RenderPipelineSettings.maxSpotShadows`, `QualityOverrides.maxSpotShadows`). Scenes keep the number they have, 4 unless they changed it, and the Ultra preset asks for 10. The first 8 have the resolution they had; the ninth and tenth half of it.

### Fixed

- Transparent objects (glass, water, sprites) no longer make the canvas itself transparent: the page's background showed through them, so they were lighter or darker than their colour in a game on a page.

## 9.9.0 (2026-12-26)

### Added

- Soft 2D cloud edges (`SkyboxShader.clouds.edgeSoftness`, 0..1, default `0.6`, persisted by `SkySettings`): decouples 2D cloud opacity from optical depth, adds smooth edge erosion (`eatenSoft`), wispy edge breakup, overhead mipmap fix without horizon aliasing, and plain-sky edge softening (`clouds.glsl`).

### Fixed

- Clouds of a sky with an atmosphere, flat and with a volume: no more straight seams across the sky where their picture repeats, seen in Firefox on Intel (OpenGL).

## 9.8.0 (2026-12-26)

### Added

- Unified static, action-based **`Input`** system (`src/input/input-system.ts`, `InputMapConfig`, `createDefaultInputMap`):
  - Abstracts input sources (keyboard, mouse, WebHID Switch controllers, Gamepad API) behind logical `button`, `axis`, and `vector2` actions (`Input.isActionPressed/Down/Released`, `Input.getAxis`, `Input.getVector2`, `Input.getMotion`, `Input.rumble`).
  - Supports activatable **Action Maps** (`enableMap`, `disableMap`, `setActiveMap`, e.g. `gameplay` vs `ui`), per-slot multiplayer (`Input.setKeyboardSlot(slot)` and per-binding `slot` overrides), `defaultJoyConMode` (`'horizontal' | 'vertical' | 'dual'` for auto-assignment/auto-pairing), direct controller helpers (`Input.pairControllers`, `Input.setSlotGripMode`, `Input.getSlots`), and JSON persistence (`loadMapJson` / `exportMapJson`).
  - `Engine.autoUpdateInput` (defaults to `true`) automatically calls `Input.update()` and `InputFrame.clear()` inside `Engine.update()`, and `Engine.destroy()` now cleans up `EngineEventManager` listeners.
  - Added `Keyboard` as a correctly-spelled alias of `Keybord`.
- Nintendo Switch controller support (`src/input/`, `SwitchControllerManager`) via **WebHID** with per-slot **Gamepad API** fallback, decoupled from WebGL2 and editor UI:
  - Supports Pro Controller (`pro`), combined Dual Joy-Con (`dual`), horizontal single Joy-Con (`single-l`, `single-r`) with 90° stick rotation and remapped face buttons, and upright single Joy-Con (`vertical-l`, `vertical-r`).
  - Canonical input contract (`south`/`east`/`west`/`north`, `shoulderL/R`, `triggerL/R`, `start`/`select`/`home`/`capture`, Y-down `leftStick`/`rightStick`, `activeGrip` telemetry).
  - Project-persisted JSON calibration (`SwitchCalibrationConfig`) with radial deadzone, axis inversion, and drift offsets resolved by default/kind/slot/device precedence.
  - Runtime grip switching (`dual` / `single` / `vertical`), player slot LED control (subcommand `0x30`), clean Bluetooth disconnect/reconnect handling, and Linux udev helper script (`scripts/setup-switch-webhid-linux.sh`).
  - 6-axis IMU support (accelerometer in G and gyroscope in deg/s via report `0x30` + subcommand `0x40`, aligned per grip mode, with primary/secondary motion in `dual` mode and gyro bias/deadzone calibration).
  - HD Rumble support (`src/input/switch-rumble.ts`, subcommand `0x48` + report `0x10`, `SWITCH_RUMBLE_PRESETS`, `rumbleSlot` / `stopRumble` with auto-stop duration and Gamepad API `vibrationActuator` fallback).

### Changed

- The guide has a site of its own, https://tugapse.github.io/omega-game-engine/guide/, with a search and coloured code, made by `npm run build-guide` without TypeDoc. It is published from `master`, and does not need a new version.

## 9.7.2 (2026-12-24)

### Fixed

- The bundles for a `<script>` tag (`dist/omega-game-engine.js` and `.min.js`) in the 9.7.1 package were still those of 9.7.0. Publishing builds all of `dist/` again now.

## 9.7.1 (2026-12-24)

### Added

- A **guide** to the public API: 15 pages with 74 examples, from a first program to terrain and speed, in `guide/` and in the documentation site. `npm run check-guide` compiles the examples and looks up every name the pages write; `npm run run-guide` runs each page in Chrome.
- The documentation links the names in the guide and in the README to their pages, and opens source links in a new tab (they could not open inside the editor's window).

### Fixed

- A scene that loads while another is on screen (`Scenes.load`, `SceneManager.loadScene`) no longer turns the one on screen black meanwhile.
- A scene from `SceneManager.loadScene` is drawn at once. Before, it stayed empty until its context was given again.
- An empty tile map or shape no longer warns about its mesh.
- The README's quick start now ends each frame with `InputFrame.clear()`: without it, `Keybord.isKeyPressed` stayed true while the key was held. It also keeps the camera's shape in step with the canvas.

## 9.7.0 (2026-12-24)

### Added

- `alphaCutoff` on `LitMaterial` and `UnlitMaterial`: above 0, texels of the main texture with less alpha are thrown away on any mesh, skinned ones too: they hide nothing behind them and cast no shadow. Before, only instanced props could; clear parts of a mesh's texture hid the sky and what was drawn after it.
- Models brought in (`ModelInstantiator`, `Prefabs.fromModel`) get an `alphaCutoff` of 0.5 for the materials whose colour texture has holes. `AlphaCutout`.
- `Shader.setDefine(name, on)`: compiles a shader again with or without a define, drawing with the program before meanwhile. `Shader.cutsAlpha`, `RendererBehaviour.alphaThreshold`.
- `Scene.physics`: a gravity and steps of the scene's own, saved with it. `scene.physics.over(options)` gives the options of its `PhysicsWorld`, from those of the game. `ScenePhysicsSettings`.

## 9.6.0 (2026-12-24)

### Added

- Animation files (`.anim`), made in the editor: keys of any property (place, turn, size, colours, numbers, switches) of an entity and of what is under it, each key with its ease (`step`, `linear`, `smooth`, `easeIn`, `easeOut`). `Animator.clipUris` takes their address (`asset://<id>`) beside `<model>#anim/<n>`, and they fade and work in controllers as any clip. `AnimationClipFile`, `TrackSampler`, `TrackBinding`, `TrackPlayer`, `AnimationClip.tracks`, `Resources.for(gl).getAnimation(uri)`. Tracks are written only while the scene runs: an edited scene keeps its own values.
- `AnimationClip.loop`: whether a clip loops when whoever plays it does not say (undefined: as the Animator's `loop`).
- Tracks with `turn: 'shortest'`: a rotation goes to the next key by the shortest turn, as bones need. Without it each angle goes on its own, as before.
- `ChannelTracks.of(root, clip)`: a model's clip as the data of an animation file, with only the keys that matter, to change it in the editor.
- `SkinnedMeshRendererBehaviour.inverseBinds` and `Transform.eulerOf(q)`.

### Fixed

- A rotation read as angles is right when it points straight up or down (90 degrees about y).
- An animation file that changes while its clip plays goes on with the new keys.
- A clip without loop no longer ends at once when its first frame has no elapsed time.

## 9.5.0 (2026-12-23)

### Added

- A behaviour's game run: `onStart` on its first frame active in a running scene, `onReady` once every behaviour that started in that frame has run `onStart`, `update` after them, and `onStop` when its entity leaves the scene, it is removed or the scene is destroyed (Stop in the editor). Pausing is not a stop. `own(cleanup)` keeps something to undo after `onStop`, such as a listener. `playPhase` tells where a behaviour is (`idle`, `started`, `ready`); the scene drives `startPlay`, `readyPlay` and `stopPlay`.
- `ScriptBehaviour`, the base of a game's scripts: its class name comes from `static metadata.name`; its public fields are saved and loaded by themselves (fields starting with `_` are left out; lists of plain data are saved too); its `update` runs only in the game, after `onStart`; and `find(Type)`, `findAll(Type)` and `need(Type)` (found once, with a clear error when the scene has none) look for the scene's other behaviours.
- `Scene.findBehaviour(Type)` and `Scene.findBehaviours(Type)`: behaviours by class across the scene's entities (a base class finds every kind). `SceneEntity.descendants()`, `tree()` (itself and its descendants), `findChild(name)` and `setShown(visible)` (the entity and everything under it).
- `Signal<T>`: a typed event; `on` (and `once`) return the function that stops listening, for `own`.
- `Prefabs.spawn(scene, uri, { name, position, parent })`: a copy of a prefab by its address while the game runs, the file read once per scene (a new Play reads it again; a failed read is tried again; `Prefabs.preload(scene, uri)` reads it ahead). `Scene.removeTree(entity)` takes an entity and everything under it out of the scene and off its parent.
- `Smooth.clamp`, `Smooth.lerp`, `Smooth.towards` and `Smooth.follow(rate, dt)` (the share of the way to follow something whatever the frame rate). `Smooth` is now exported.
- `Scene.MAX_STEP` (0.1 s): a running scene plays a longer frame (a hiccup, a hidden tab) as this long, so the game slows down instead of jumping.
- `EntityBehaviour.updatesOutsideGame`: when false, the behaviour's `update` runs only in the game, after `onStart` and `onReady`: no `update(0)` from the entity's `initialize`, and none from the editor's main-camera update. True by default: built-in behaviours set themselves up in that first frame.

- Entity and prefab references for scripts: `@entity` (or `@entity(Behaviour)`) on a `SceneEntity | null` field and `@prefab` on a string field. The field spec gets `reference: { kind, behaviour? }`, so an editor can show a slot to drop an entity or a prefab in, or to search for one.

### Changed

- `onStart`, `onReady`, `onStop` and `own` now belong to every behaviour and are called by the scene. A script that already had methods with these names (such as a game's own base class) gets them called by the engine: rename them, or move the script to `ScriptBehaviour`.
- A behaviour's field that holds an entity is saved as a reference (`{ "$entity": "<uuid>" }`) instead of a copy of the entity, and found again once the scene's (or a placed prefab's) entities exist (`EntityRefs`). Inside a prefab the reference follows the placed copy. An entity that is not found leaves the field null, with a warning, and the reference is kept when saving again.

## 9.4.0 (2026-12-22)

### Added

- 2D shadows: sprites, tilemaps and sprite shapes with `castShadows2D` block the light of point and spot lights with `castShadows` (at their `shadowStrength`). Lit 2D renderers in the way fall in shadow; a caster keeps its own face lit. `Shadows2DPass` draws an occlusion mask around the camera each frame (nothing when there is no caster or no such light). `Shadows2DArea` and `Shadows2DLights` are pure and exported.

### Fixed

- Thin lines between tiles (and between frames of a sprite sheet): frames are sampled a hair inside their edges (`SpriteSheet.EDGE_INSET`, and an `inset` argument of `frameUv`), so a pixel on the edge no longer reads the next tile of the image.
- The editor's entity picker shader can skip clear pixels (`u_alphaTest`), so a click on a sprite's transparent margin reaches what is behind it.

## 9.3.0 (2026-12-22)

### Added

- Animator controller: `animator.controller` holds states (a clip each, with speed and loop), transitions (from a state or any state, blend time, exit time, conditions) and float/bool/trigger parameters; scripts drive it with `set`, `get`, `trigger`, `resetTrigger`, `enterState`, `state` and `onStateChanged`. Saved with the Animator; `AnimatorControllers` and `AnimatorStateMachine` are pure and exported.
- 2D games: `SpriteRendererBehaviour` (an image or a frame of a sprite sheet in the XY plane, sized by `pixelsPerUnit`, with pivot, flips, tint and `pixelArt` nearest filtering), `SpriteAnimatorBehaviour` (named clips of frames, `play(name)`), `TilemapBehaviour` (a grid of tiles from a tile set drawn as one mesh; `solid` tiles become as few box colliders as cover them while the game runs), and the pure `SpriteSheet`, `SpriteMesh`, `SpriteClipPlayer` and `TileGrid`.
- Built-in sprite shapes `BuiltinTextures.spriteSquare`, `spriteCircle` and `spriteTriangle` (64 × 64 white; one unit wide at 64 pixels per unit).
- `SortingLayers`: named layers, back to front, that 2D renderers are drawn in; `RendererBehaviour.drawOrder` sorts the transparent list before distance (0 for every renderer that is not 2D).
- `Camera.drawSkybox` (off leaves the sky out of that camera's view) and `Camera.background` (the colour its view clears to, sRGB; null keeps the canvas's): what 2D scenes and the editor's 2D view use.
- `Rapier2DBackend`: Rapier 2D (`@dimforge/rapier2d-compat`, an optional peer dependency) behind the same `PhysicsBackend`: bodies move in the XY plane and turn around Z, keep their depth, and 3D collider shapes are cut by the plane.
- 2D lighting: `SpriteShader` draws sprites, tilemaps and sprite shapes; with their `lit` switch on, the scene's ambient, point, spot and directional lights light them in the XY plane (by the distance across the plane, so a light at any depth works). Scenes saved with the unlit shader move to it as they load.
- `SpriteShapeBehaviour`: a shape through points (closed or open, straight or a Catmull-Rom curve) filled with a repeating image and edged with another along its outline; `solid` shapes collide while the game runs (the inside, or a strip along an open line). With the pure `ShapePath`, `ShapeFill` (ear clipping) and `SpriteShapeMesh`.
- Inspector attributes (`src/core/inspector/`): decorators a script puts on its fields to shape how an editor shows them, as Unity's do: `@header`, `@space`, `@label`, `@tooltip`, `@description` (also on a class), `@hidden`, `@readOnly`, `@range`, `@min`, `@max`, `@unit`, `@enumOf` and `@order`. They only write to the class's decorator metadata (`Symbol.metadata` gets the shared `Symbol.for` stand-in when the engine loads) and change nothing in how a field is saved. `defineInspector<T>()` declares the same as a static `inspector`, with the field names checked and no decorators; `getInspectorSpec(classOrInstance)` reads both, with every parent class merged in field by field.
- Inspector specs on `RendererBehaviour`, `MeshRendererBehaviour`, `InstancedMeshRendererBehaviour`, `ColorMaterial`, `UnlitMaterial` and `LitMaterial` (namespaces `renderer` and `material`): sections, lists for the drawing enums, sliders for the lit surface, runtime state hidden. `defineInspector<T, Extra>` names private fields in `Extra`; fields with the same `header` share one section, and `order` sorts inside it.
- `PhysicsWorld.raycast(origin, direction, maxDistance, solid, ignore)`: the ray passes through the colliders of the entity `ignore` (a character looking for the ground or a wall from inside its own body), in 2D and 3D.
- `MeshRendererBehaviour.useMeshUri(uri)`: draws a mesh of a model file from now on (an editor's mesh slot), before or after the renderer starts.
- OBJ models: `ObjModelParser` reads a Wavefront `.obj` file as a model (a node and a mesh for each object, group and material; faces of any size; relative indices; normals made when the file has none), so `Resources.model`, `ModelInstantiator` and `Prefabs.fromModel` take OBJ as they take FBX and COLLADA. The `.mtl` file it names is not read: its materials are white, by name.
- `Animator.clipNames`: the name each clip of `clipUris` plays by (saved only when one is given), as clips of different files often share one; `Animator.reloadClips()` loads them again after the lists change.

### Fixed

- `Keybord.isKeyDown()` is true while the key is held (it read the keys released in this frame), and `Keybord.isKeyPressed()` only in the frame the key goes down (it was true while held; auto-repeat no longer counts).
- A linked prefab instance whose prefab was made again with new ids (a model imported again) lost every override when the scene opened: `PrefabInstances.refreshAll` now matches the ids by place (`PrefabInstances.rekey`), and `PrefabIdMatch.keepIds` lets a re-import keep the ids of the prefab it replaces.

- An Animator playing in the editor no longer turns on its entity's `updateInEditor`, which ran every behaviour of the entity (game scripts included) while editing: behaviours now say `updatesInEditor`, and the scene updates only those on entities not set to update in the editor.
- A tilemap painted while empty is drawn (its mesh is built before the frame leaves out empty renderers), and its colliders join the physics world even when the world's backend loads after the scene starts.

## 9.2.0 (2026-12-21)

### Added

- What a shader graph may read of the scene (`glsl/graph/graph-scene.glsl`, in the lit and unlit graph shaders): `graphObjectPosition()`, `graphObjectScale()`, `graphScreenUv(position)`, `graphScreenAspect()`, `graphCameraForward()`, `graphMainLightDirection()`, `graphMainLightColor()` and `graphAmbientLight(normal)`. Unlit graphs now have the frame's lights too.
- A shader graph may read what is drawn behind it: a compiled graph with `readsScene: true` gets the scene's colour and depth copy (`graphSceneUv()`, `graphSceneColor(uv)`, `graphSceneDistance(uv)`, `graphPixelDistance(position)`), on the transparent render layer. `Shader.readsScene` tells the renderer, as water does.
- Lit shader graphs may light themselves (toon, custom lighting): `glsl/graph/graph-lighting.glsl` gives `graphDirectLight(normal)` (every light, with shadows), `graphLocalLight(normal)` (point and spot lights) and `graphMainShadow(normal)`; with `#define GRAPH_LIT_COLOR` in its declarations, a graph's `GraphOutput.litColor` replaces the engine's lighting (emission and fog still added).
- `ShaderGlobals.set(name, value)`: values a game sets once for every shader graph that reads them (a number, a vector or a colour: the player's position, a water level). A compiled graph lists them in `globals`, with the default it uses until the game sets one.
- Shader graphs may move their vertices: a compiled graph's `vertex` stage (declarations and a body that sets `offset`, in world space) is added to `default.vert` under `GRAPH_VERTEX` (`fillGraphVertex`, `graphVertexSource`). Shadows still use the mesh as it is.
- Shader graph functions for water and glass (lit and unlit graphs, `@INCLUDE_GRAPH_REFLECTION`): `graphSceneReflection(from, direction)` (the scene on the screen mirrored, with how sure the hit is); and in lit graphs `graphEnvironment(position, direction, blur)` (the sky and probes), `graphFog(color, position)` and `graphHighlight(normal, toEye, sharpness)` (the directional lights' glints). `#define GRAPH_NO_FOG` leaves a lit graph's fog to the graph.
- A compiled graph's vertex stage may say how far it moves the vertices (`vertex.reach`, in metres): `Shader.boundsMargin` grows the renderers' culling bounds by as much, so moved meshes are not cut while still in view.
- `WaterVolumeBehaviour`: the water under a surface drawn by something else (a shader graph), as big as its entity's scale: the view from under water, `heightAt`/`isUnder` with waves of its own, and `levelGlobal`, which gives its level to shader graphs as a global value. `UnderwaterEffect` takes any `UnderwaterSource` (the engine's water or a volume); `sheetHeightAt` is the shared sheet maths.

### Changed

- The frame's lights block (`LightsBlock`, `skyLightAt`, `ambientAt`) is its own include, `@INCLUDE_LIGHTS_BLOCK`; `light.frag` asks for it.

## 9.1.0 (2026-12-21)

### Added

- Shader graphs, as a game gets them: the editor compiles a graph of nodes into a `.shader.json` file (`CompiledShaderGraph`: the mode, the GLSL and the properties a material may set), and the engine draws it. `GraphMaterial` names the file (`graphUri`) or holds the graph (`graph`) and has its own `values` and `textures` for the graph's properties; `GraphShader` lights the surface as `LitShader` does (shadows, reflections, fog) and `GraphUnlitShader` draws it as it is. Renderers with the same graph share one program, and `rebuild()` compiles a changed graph again. Up to 8 textures a graph (`GRAPH_TEXTURE_UNITS`).
- The playground's "Shader graph" scene, with a lit and an unlit graph.
- Material files (`.mat`): a material saved on its own and shared by every renderer that names it, so a change to it shows on all of them. `Resources.for(gl).materials` loads them once; `RendererBehaviour.useMaterialAsset(uri)` draws with one (`materialAssetUri` says which); `MaterialAssets` reads and writes them and picks the shader that draws a material. Materials have an `assetUri`: a scene keeps a copy of a shared material beside it, drawn until the file is loaded.
- `RendererBehaviour.useShader(shader)` gives a renderer another shader, made ready at once when the renderer already is. `graphInputSource()` is the GLSL every graph is written against, for editors that preview graphs.

### Changed

- The lit shader shades a `Surface` (glsl `defaultSurface`, `shadeSurface`): the same look, the lighting no longer reads the material's maps itself. `Shader.editSource` lets a subclass change a stage's GLSL before it compiles.

## 9.0.0 (2026-12-19)

### Added

- Skies can have an atmosphere (`SkyboxMaterial.atmosphere`): their colours come from the sun's height through air like the Earth's, with `turbidity`, `airDensity`, `airColor`, `skyBrightness`, `nightColor` and `altitude`. Off by default and in skies saved before, which draw as they did.
- In such a sky `SunBehaviour` gives the sun's light the colour and strength the air leaves it (`sun.colorFromSky`), and the fog the colour of the horizon. Without a `SunBehaviour`, the sun is where the scene's directional light comes from.
- The clouds of a sky with an atmosphere are a layer over a round Earth, lit by the sun through themselves (or by the moon at night), with their own edges and relief, that goes into the air far away. `weather` is how much they cover, `speed` the wind in km/s, and there is thin ice over them: `SkyboxShader.clouds.thickness` and `cirrus`. They cost about as much as the plain sky's.
- The sun, moon and stars of a sky with an atmosphere: a sun as wide as `SkyboxShader.sun.size` (degrees), brighter than white and darker at its edge; a moon lit from where the sun is, whose phase tells where it is in the sky (`SunBehaviour.moon.followsPhase`, `SkyboxShader.moon.size`); stars of many strengths and colours that twinkle, and the Milky Way (`stars.twinkle`, `stars.milkyWay`).
- The clouds of a sky with an atmosphere shade the terrain, the water and lit materials under them, as dark as `SkyboxShader.clouds.shadows`. The clouds stay over their place in the world as the camera moves.
- Clouds with a volume, for skies with an atmosphere: `SkyboxShader.clouds.volumetric` (off by default) and `height`. They are drawn over the whole sky a strip a frame, so they cost about as much as the flat ones whatever the size of the screen; they are where the flat ones and their shadow are, and reflections have them. They are seen from under them: the camera cannot go through them. `EngineQuality.clouds` (`CloudQuality`: `Flat`, `Volume`, `Fine`) is a field of the quality presets, the pipeline's settings and the game's own levels.
- Rays of the sun between clouds, trees and hills, in skies with an atmosphere: `SkyboxShader.sun.rays` (0, none, by default). Only the main camera's view has them.
- `SkyboxMaterial.panorama`: a picture of the whole sky, twice as wide as high, from an `.hdr` or any image, with `panoramaRotation` and `panoramaExposure`. It also gives the reflections and the light from all around. `HdrImage` reads the files.
- The sun, moon, clouds and stars of a sky are saved with its renderer. Before, only a `SunBehaviour` kept them.
- The fog of a scene whose sky has an atmosphere takes the colour of the sky behind it, in every direction: far things go into the sky (`SceneFog.colorFromSky`, on by default; off, it has `color`).
- Clouds have a seed and a wind: `SkyboxShader.clouds.cloudSeed` (which did nothing before) and `windDirection`.
- `npm run bench:sky` times the sky, looks for jumps along a day and draws it at several hours (`--atmosphere` for a sky with one, `--clouds` for its clouds).

### Changed

- **Breaking:** how the sky looks is set in one place, the sky (`SkyboxShader.sun`, `moon`, `clouds`, `stars`). `SunBehaviour` had its own copy and wrote it over the sky's; now it has only the day: the time, where the sun and the moon go, the light and the shadows. Gone from it: `clouds`, `stars`, `sun.show`, `sunSize`, `sunFalloff`, and `moon.show`, `color`, `phase`, `earthshine`, `terminatorSoftness`, `enableRotation` and `rotationSpeed`. Scenes that had them need them set in their sky, and scripts change the sky's: `shader.clouds.wheatherCondition` for `sun.clouds.weather.value`.
- The moon's phase (`SkyboxShader.moon.moonPhase`) goes on only while the game runs, and not in an editor.
- `SkyboxShader` starts with the values `SunBehaviour` had for the clouds, stars, moon and sun.
- The sky costs about half with clouds or at night: its noise is read from a small texture (`SkyNoise`), and the parts a sky does not have are left out of its program. Clouds keep their look and how much they cover, but not their exact shapes.
- `cloudRepetition` adds finer layers to the clouds (up to 8 in all). Before it repeated nearly the same one, which only made more clouds.

### Fixed

- The sun and the moon are hidden by the horizon instead of being drawn over the ground.
- Nightfall and dawn without jumps: the light around the sun fades after it sets, the stars come out little by little, and the strengths of the sun's light and of the moon's change smoothly.
- The stars keep their shapes as they turn.
- A part of a shader that is asked for twice is included in both places.
- `SunBehaviour` saved a whole copy of the scene's sky inside itself.
- The moon's phase: the documentation had it backwards. 0 is the full moon and 0.5 the new one.

## 8.2.0 (2026-12-19)

### Added

- Water mirrors the scene's sky: its colours, clouds, moon and the light around the sun, as they change with the time of day (`WaterBehaviour.reflectionSource`). `reflectionColor` tints it. Waters saved before keep their single colour (`'color'`).
- `SkyReflection`: the sky as a cubemap with a level for each roughness, at the texture unit `REFLECTION_UNITS.sky`, for renderers whose `reflectsSky` is true. It is taken only while one of them is in sight and only when the sky changes, a little each frame.
- Sky light: with `SkyboxRenderer.lightsScene` the sky lights everything with its own colours, the sky's from above, the horizon's from the sides and the ground's from below, as they change (`lightIntensity` for how much). It takes the place of the single ambient colour; an ambient light in the scene adds to it. Off in skies saved before.
- New waters also mirror what stands around them (`reflectionSource = 'scene'`): what is on the screen is found by following the reflected ray through it, and the rest comes from the reflection probe or the sky.
- `LitMaterial.reflection` and `metallic`: lit materials reflect what is around them, sharper the smoother they are, and metals tint it with their colour. Both are 0 by default, which draws as before.
- `ReflectionProbe`: photographs the scene around its entity, and lit materials and water inside its box (the entity's scale) reflect that in place of the sky, with the walls where they are. It can give the light from all around too (`ambient`). `updateMode` says when it photographs: once the scene has loaded, every so many frames while it is in sight (`everyFrames`: 1 keeps renewing, more for places where little moves), or when a script calls `capture()`. Water uses the probe at the place of its sheet nearest the camera, so one sheet can be many lakes. A renewal is spread over 13 frames. `RendererBehaviour.inReflections = false` leaves a renderer out.
- Quality setting `reflections` (`ReflectionQuality`: the sky, probes, the screen, the screen finely), in the presets and in `QualityProfiles`.
- Under water: while the camera is below a `WaterBehaviour`'s surface everything takes the water's colour with the distance, sways, and is lit by the net of light the waves draw and by shafts of sunlight. With the camera half in, only the part under the surface changes. `underwater` is its strength (0 turns it off), with `underwaterSight`, `underwaterSway`, `caustics` and `sunRays`; waters saved before get it too. `WaterBehaviour.isUnder(point)` tells scripts whether something is in the water.

### Changed

- Seen from under it, water shows what is above only when looking up steeply; at a low angle it mirrors the water, as real water does.
- Softer foam on water: it comes in patches, its bubbles show all over it, and it thins out into the water's edge instead of ending there in a line.

## 8.1.0 (2026-12-19)

### Added

- Water: `WaterBehaviour` makes its entity a sheet of water as big as its scale. It has waves, a colour that goes from shallow to deep with the depth of what is under it, refraction, the sun's glint, and foam where it is shallow: at the shore and around what stands in it. `heightAt(x, z)` gives the surface's height, waves included, to float things on it.
- Transparent things above water are drawn over it and those below are seen through it, wherever the middle of the water is.
- Interface: `UiCanvas` draws the elements under its entity on the screen, over the finished picture (sharp at any render scale, and tone mapping does not touch it), or on a plane in the world. Elements are entities with a `UiRect` (anchors, pivot, position, size) and what they are: `UiPanel`, `UiImage` (nine slices, filled in part), `UiText`, `UiProgress`, `UiButton`, `UiToggle`, `UiSlider`, `UiInput`, `UiLayout` (row, column, grid), `UiScroll`, and `UiAppear` for how they come in. `UiFactory` makes them ready to use, and `canvas.tweens` moves their numbers over time.
- The interface gets the pointer before the game: `PointerState.overUi` and `Pointer.overUi` tell, and `Mouse` does not see presses or wheel turns it took. A canvas with `modal` takes all the input while it is shown, and is also used with the arrows, Tab and Enter, or a gamepad.
- Text: `TextBehaviour` writes in the world, at its entity's place, with any font file of the project (`font: 'asset://…'`) or of the device, outline, shadow and wrapping, and can always face the camera. Characters are turned into distances when they are first needed, so they stay sharp at any size and any alphabet the font has works (scripts that join their letters, such as Arabic, do not).
- Transparent meshes can read the scene behind them: a renderer whose `readsScene` is true finds the view's colour and depth at `SCENE_COPY_UNITS`. They are copied only in views that draw one.

## 8.0.0 (2026-12-18)

### Fixed

- Distant trees made of props lost their leaves (and grass and stones of props part of their mesh): a level of detail picked while the shader was still compiling drew the new mesh's index count with the first level's buffers.
- A lit material's maps are all bound before its draw. They were bound from asynchronous code, the later ones after the draw (with GL errors), and a map still loading was replaced by the white one for good.

### Changed

- Drawing costs much less CPU: each program's uniform and attribute locations are asked for once, uniforms are sent only when their value changes, and each mesh is bound as a vertex array. `Shader.setFloat`, `setVec3`… skip a value the program already has, so a uniform set through them must not also be set with `gl.uniform*` directly.
- Opaque meshes are drawn nearest first by where the mesh is, not by its entity's position, and cut-out ones (`RendererBehaviour.alphaCutoutDraw`) after the solid ones.
- The protected `MeshRendererBehaviour` members for map locations and default textures are gone: `LitShader` binds its own maps.
- Terrain plants and prop rocks are kept in a quadtree of 32 m cells and drawn by one batch per look and level of detail: what is behind the camera is not looked at, each cell has its own level of detail, and the number of draws no longer grows with the number of chunks. `TerrainVegetationBehaviour` has no entity per chunk any more.
- Shadow casters outside every light's view are not updated, compared or drawn, and plants cast shadows with the next coarser mesh.
- The ground's shader is compiled for the number of layers the terrain has, not always 8: about a quarter less GPU time with 4 layers, and the same picture.
- The sun's shadow map moves in steps of 1/32 of its width, so it is reused while the camera moves within one instead of being drawn again every frame. The sun's shadows now fade out before the edge of the map instead of ending in a line, by the distance to the camera.
- Outcrops made from props use the props' levels of detail (they were always drawn with the finest).

### Added

- Impostors: far away, trees and rocks made from props are drawn as three crossed upright planes and a level one, with photographs of the prop (colours and normals) taken by the engine the first time they are needed, so props baked before have them too. They start at the prop's first level-of-detail distance and the two looks dissolve into each other. `impostors = false` on `TerrainVegetationBehaviour` or `TerrainOutcropsBehaviour` keeps the meshes.
- `TerrainVegetationBehaviour.roundLight` lights each tree as a ball, with normals from the centre of its crown instead of its leaves' own, in its meshes and its impostor alike: even light. Off by default. (`InstancedMeshRendererBehaviour.roundLight` for other instanced meshes.)
- `Scene.spatialIndex`: an optional quadtree or octree of the scene's entities, so views and lights do not test every one. `mode` is `none` (the default, and for scenes saved before), `quadtree` or `octree`; `updateInterval` is how many frames the tree waits to be updated for what moved. What is drawn is the same with any of them. Worth it from several thousand entities on. `Transform.version` tells when an entity moved.
- `QualityProfiles`: a game's own quality levels, named overrides on top of each scene's settings. `load(set)`, `names`, `use(name)`, `current` and `suggested(gl)` (one for computers, one for phones); scenes are not changed.
- `RenderPipeline.stats`: the last frame's draws and triangles by kind (`ground`, `plants`, `grass`, `rocks`, `pebbles`, `objects`, `shadows`); `RendererBehaviour.statsGroup` names a renderer's.
- `npm run bench:terrain` measures terrain scenes in headless Chrome: CPU and GPU time, GL calls, and draws by kind.
- `LooseTree`, `QuadTree`, `Boxes`, `PlantField` and `PlantCells`; `TerrainVegetationBehaviour.drawDistance`, off by default, thins the plants out and stops drawing them past a distance.
- Renderers can choose what to draw by view: `RendererBehaviour.prepareView()`, `prepareShadows()`, `shadowOnly` and `isEmpty`.
- `ProgramState`, `FallbackTextures`, `Shader.programState`, `Shader.setVec4Array()`, `Shader.bindVertexArray()` and `Shader.unbindVertexArray()`.

## 7.1.0 (2026-12-18)

### Fixed

- `LitMaterial` saves and loads its specular, roughness, ambient occlusion and emissive maps itself, so a material saved alone (in a prefab or a material file) keeps them. Its `specularStrength` is loaded again: it was saved but every material came back with the default shine. Files saved before, with the maps beside the material in `LitShader`, load as before.
- Renderers save how they draw: `renderLayer`, `castShadows`, `enableBlend`, `blendMode`, `enableCullFace`, `cullFace`, `faceWinding`, `enableDephTest`, `dephMode` and `writeToDephBuffer`. A transparent object turned opaque when its scene was saved and opened again. Scenes saved before keep each renderer's defaults.
- Fog is measured per pixel. It was measured at the vertices and interpolated, so a large triangle with the camera near its middle took the colour of the fog of its far corners (a big ground plane looked all fogged).

### Added

- `LitMaterial.EXTRA_MAP_DEFAULTS`, `LitMaterial.extraMapKeys()` and `LitMaterial.extraMapsFromJson()`; `RendererBehaviour.DRAW_SETTINGS` and `RendererBehaviour.drawSettingsOf()`.

## 7.0.0 (2026-12-17)

### Changed

- **Breaking: the loose functions are static methods of classes.** The engine exported some 200 functions; they now live in classes by subject (`Heightmaps`, `TerrainBrush`, `Prefabs`, `Biomes`…), and the old names are gone. What they do, their parameters and their results are the same, and files saved by older versions load as before. The exported constants, types and existing classes keep their names.

| Before | Now |
|---|---|
| `componentCount` | `AnimationSampler.componentCount` |
| `findKey` | `AnimationSampler.findKey` |
| `sampleChannel` | `AnimationSampler.sample` |
| `audioFilterPreset` | `AudioFilterPresets.create` |
| `applyFilter` | `AudioFilters.apply` |
| `filterFromJson` | `AudioFilters.fromJson` |
| `filtersFromJson` | `AudioFilters.listFromJson` |
| `makeBiome` | `Biomes.make` |
| `defaultBiomes` | `Biomes.defaults` |
| `softNoise` | `Biomes.softNoise` |
| `baseValue` | `Biomes.baseValue` |
| `biomeWeightsFromBase` | `Biomes.weightsFromBase` |
| `applyBiomeOverrides` | `Biomes.applyOverrides` |
| `biomeField` | `Biomes.field` |
| `readBiomeOptions` | `Biomes.read` |
| `cloneBiomeOptions` | `Biomes.clone` |
| `packBiomeLayers` | `Biomes.packLayers` |
| `biomeCover` | `Biomes.cover` |
| `builtinTextureUrl` | `BuiltinTextureUrls.of` |
| `mergePlaced` | `BuiltinTrees.merge` |
| `treeParts` | `BuiltinTrees.parts` |
| `defaultTrees` | `BuiltinTrees.species` |
| `caveRoofOpens` | `CaveDrafts.roofOpens` |
| `emptyCaveDraft` | `CaveDrafts.empty` |
| `addCaveNode` | `CaveDrafts.addNode` |
| `removeCaveNode` | `CaveDrafts.removeNode` |
| `setCaveNodeKind` | `CaveDrafts.setNodeKind` |
| `linkCaveDraft` | `CaveDrafts.link` |
| `caveNodeWorld` | `CaveDrafts.nodeWorld` |
| `cavePathBetween` | `CaveDrafts.pathBetween` |
| `draftToCave` | `CaveDrafts.toCave` |
| `caveToDraft` | `CaveDrafts.fromCave` |
| `caveMesh` | `CaveMesher.create` |
| `caveHoles` | `CaveMesher.holes` |
| `groundChecksum` | `CaveMesher.groundChecksum` |
| `pitCave` | `CaveShape.pit` |
| `caveBounds` | `CaveShape.bounds` |
| `boxesMeetXZ` | `CaveShape.boxesMeet` |
| `caveDistance` | `CaveShape.distance` |
| `mouthRoughness` | `CaveShape.mouthRoughness` |
| `caveShapes` | `CaveShape.pack` |
| `chunkVertexCount` | `ChunkMesh.vertexCount` |
| `skirtSource` | `ChunkMesh.skirtSource` |
| `chunkIndices` | `ChunkMesh.indices` |
| `chunkCollisionMesh` | `ChunkMesh.collision` |
| `fillChunkVertices` | `ChunkMesh.fillVertices` |
| `chooseLod` | `ChunkMesh.chooseLod` |
| `decodeAudio` | `ClipLibrary.decode` |
| `isCollada` | `ColladaParser.isCollada` |
| `parseCollada` | `ColladaParser.parse` |
| `distortionCurve` | `DistortionFilter.curveFor` |
| `defaultEmission` | `Emission.defaults` |
| `qualityPreset` | `EngineQuality.preset` |
| `parseFbx` | `FbxParser.parse` |
| `eulerToQuat` | `FbxParser.eulerToQuat` |
| `fbxVersion` | `FbxReader.version` |
| `isFbx` | `FbxReader.isFbx` |
| `readFbx` | `FbxReader.read` |
| `readAsciiFbx` | `FbxReader.readAscii` |
| `fbxChild` | `FbxReader.child` |
| `fbxValue` | `FbxReader.value` |
| `buildFrameData` | `FrameDataBuilder.build` |
| `grassTuft` | `GrassTiles.tuft` |
| `grassTile` | `GrassTiles.create` |
| `grassFalloff` | `GrassTiles.falloff` |
| `splitGrass` | `GrassTiles.split` |
| `groundTexture` | `GroundTextures.create` |
| `gridBounds` | `Heightmaps.boundsOf` |
| `gridArea` | `Heightmaps.areaOf` |
| `sampleField` | `Heightmaps.sample` |
| `smoothHeightmap` | `Heightmaps.smooth` |
| `exportHeightmap` | `Heightmaps.fromTerrain` |
| `importHeightmap` | `Heightmaps.toTerrain` |
| `heightmapToRaw` | `Heightmaps.toRaw` |
| `rawToHeightmap` | `Heightmaps.fromRaw` |
| `rgbaToHeightmap` | `Heightmaps.fromRgba` |
| `heightmapToRgba` | `Heightmaps.toRgba` |
| `erode` | `HydraulicErosion.erode` |
| `cleanLastFrame` | `InputFrame.clear` |
| `packInstance` | `Instancing.pack` |
| `instanceBounds` | `Instancing.bounds` |
| `bindInstances` | `Instancing.bind` |
| `unbindInstances` | `Instancing.unbind` |
| `packLights` | `LightsUBO.pack` |
| `instantiateModel` | `ModelInstantiator.instantiate` |
| `fitCollider` | `ModelInstantiator.fitCollider` |
| `parseModelPartUri` | `ModelPartUri.parse` |
| `modelPartUri` | `ModelPartUri.of` |
| `outcropRocks` | `OutcropRocks.place` |
| `outcropMeshes` | `OutcropRocks.meshes` |
| `outcropInstances` | `OutcropRocks.instances` |
| `outcropEntryInstances` | `OutcropRocks.entryInstances` |
| `packedSphere` | `PackedMeshData.sphereOf` |
| `pebbleTile` | `PebbleTiles.create` |
| `stoneSpheres` | `PebbleTiles.spheres` |
| `stonyLayers` | `PebbleTiles.stonyLayers` |
| `plantChannelIndex` | `PlantChannels.index` |
| `paintedFit` | `PlantChannels.fit` |
| `isPrefabInstance` | `PrefabInstances.is` |
| `prefabInstanceRoot` | `PrefabInstances.rootOf` |
| `instanceOverrides` | `PrefabInstances.overrides` |
| `updateInstanceOverrides` | `PrefabInstances.updateOverrides` |
| `refreshPrefabInstance` | `PrefabInstances.refresh` |
| `refreshPrefabInstances` | `PrefabInstances.refreshAll` |
| `emptyOverrides` | `PrefabOverrides.empty` |
| `overrideCount` | `PrefabOverrides.count` |
| `idOf` | `PrefabOverrides.idOf` |
| `computeOverrides` | `PrefabOverrides.compute` |
| `applyOverrides` | `PrefabOverrides.apply` |
| `prefabContentHash` | `PrefabOverrides.contentHash` |
| `isPrefabData` | `Prefabs.isData` |
| `entitySubtree` | `Prefabs.subtree` |
| `prefabFromEntity` | `Prefabs.fromEntity` |
| `prefabFromInstance` | `Prefabs.fromInstance` |
| `modelToPrefab` | `Prefabs.fromModel` |
| `instantiatePrefab` | `Prefabs.instantiate` |
| `remapPrefabIds` | `Prefabs.remapIds` |
| `readPropBin` | `PropBinFile.read` |
| `makePropDraw` | `PropDraws.create` |
| `setPropLod` | `PropDraws.setLod` |
| `propUnit` | `PropEntries.unit` |
| `scaledEntry` | `PropEntries.scaled` |
| `propEntry` | `PropEntries.create` |
| `readPropEntries` | `PropEntries.read` |
| `writePropEntries` | `PropEntries.write` |
| `entryFit` | `PropEntries.fit` |
| `pickEntry` | `PropEntries.pick` |
| `propMesh` | `PropSets.mesh` |
| `propLodAt` | `PropSets.lodAt` |
| `propSetFromBin` | `PropSets.fromBin` |
| `loadPropTexture` | `PropSets.loadTexture` |
| `loadPropSet` | `PropSets.load` |
| `disposePropSet` | `PropSets.dispose` |
| `entryTile` | `PropTiles.create` |
| `splitVariants` | `PropTiles.splitVariants` |
| `isRenderTextureUri` | `RenderTexture.isUri` |
| `renderTextureUri` | `RenderTexture.uriOf` |
| `icosphere` | `RockMesh.icosphere` |
| `rockMesh` | `RockMesh.create` |
| `rockVariants` | `RockMesh.variants` |
| `noise3D` | `RuleNoise.value` |
| `ruleNoise` | `RuleNoise.at` |
| `ruleWeight` | `RuledErosion.weight` |
| `thermalErosion` | `RuledErosion.thermal` |
| `erodeByRules` | `RuledErosion.erode` |
| `textureMapsOf` | `Scene.textureMapsOf` |
| `seededRandom` | `SeededRandom.create` |
| `directionalMatrix` | `ShadowMatrices.directional` |
| `directionalDepthRange` | `ShadowMatrices.directionalDepthRange` |
| `spotFov` | `ShadowMatrices.spotFov` |
| `spotMatrix` | `ShadowMatrices.spot` |
| `cubeFaceFor` | `ShadowMatrices.cubeFaceFor` |
| `pointMatrices` | `ShadowMatrices.point` |
| `planShadows` | `ShadowPlanner.plan` |
| `packShadows` | `ShadowPlanner.pack` |
| `sharedMeshBuffers` | `SharedMeshes.buffers` |
| `hasSharedBuffers` | `SharedMeshes.has` |
| `releaseSharedBuffers` | `SharedMeshes.release` |
| `uploadPacked` | `SharedMeshes.uploadPacked` |
| `distanceGain` | `SpatialAudio.distanceGain` |
| `coneGain` | `SpatialAudio.coneGain` |
| `toListenerSpace` | `SpatialAudio.toListenerSpace` |
| `spatialMix` | `SpatialAudio.mix` |
| `brushFalloff` | `TerrainBrush.falloff` |
| `sculpt` | `TerrainBrush.sculpt` |
| `touchAround` | `TerrainBrush.touchAround` |
| `paint` | `TerrainBrush.paint` |
| `fillSplat` | `TerrainBrush.fillSplat` |
| `paintPlants` | `TerrainBrush.paintPlants` |
| `clearSplat` | `TerrainBrush.clearSplat` |
| `cutHoles` | `TerrainBrush.cutHoles` |
| `packHoleBits` | `TerrainBytes.packHoles` |
| `unpackHoleBits` | `TerrainBytes.unpackHoles` |
| `fillChunk` | `TerrainGrowth.fillChunk` |
| `cellHeight` | `TerrainHeights.inCell` |
| `encodeHeights` | `TerrainHeights.encode` |
| `decodeHeights` | `TerrainHeights.decode` |
| `makeLayer` | `TerrainLayers.make` |
| `defaultLayers` | `TerrainLayers.defaults` |
| `terrainAutoWeights` | `TerrainLayers.autoWeights` |
| `packLayerUniforms` | `TerrainLayers.packUniforms` |
| `cachedGroundTexture` | `TerrainMaterial.groundTexture` |
| `relief` | `TerrainRelief.at` |
| `heightField` | `TerrainRelief.heightField` |
| `reliefField` | `TerrainRelief.field` |
| `generateFrom` | `TerrainRelief.generateFrom` |
| `generateRelief` | `TerrainRelief.generate` |
| `speciesFit` | `TerrainScatter.fit` |
| `scatter` | `TerrainScatter.place` |
| `caveLayers` | `TerrainShader.caveLayers` |
| `terraceHeight` | `TerrainShaping.terraceHeight` |
| `terrace` | `TerrainShaping.terrace` |
| `stampProfile` | `TerrainShaping.stampProfile` |
| `stamp` | `TerrainShaping.stamp` |
| `ramp` | `TerrainShaping.ramp` |
| `matrixRotation` | `Transform.rotationOf` |
| `computeEnvelopeTiming` | `VoiceFactory.envelopeTiming` |
| `parseXml` | `Xml.parse` |
| `xmlChild` | `Xml.child` |
| `xmlChildren` | `Xml.children` |
| `xmlDescendants` | `Xml.descendants` |

### Added

- `RigidBodyBehaviour.freezePosition` and `freezeRotation`: the axes of the world a body does not move along or turn around. `freeze()` changes them while the game runs. Other physics backends need the new `setFrozenAxes`.

### Fixed

- Heights outside the terrain's `heightRange` (-64 to 192 m by default) are no longer cut when the scene is saved or the heightmap exported: the range widens to hold them (`TerrainGrid.fitHeightRange`).

## 6.12.0 (2026-12-15)

### Added

- **Changing scenes by name**: `Scenes.load('Level 2')` from a script loads a scene and changes to it between two frames; `Scenes.names` and `Scenes.current` list them. What runs the game says where the scenes are with `Scenes.setHost` (`SceneHost`: `names`, `prepare`, `activate`, `failed`). A later request replaces one still loading.
- **3D sound**. `AudioEmitterBehaviour` plays audio files where its entity is (clips by name or by chance, volume, pitch and its variation, loop, categories, distances, rolloff, cone, filters, a send to the shared reverb) and `AudioListenerBehaviour` says where the game is heard from, with a volume and filters over everything; without one the main camera listens. Add a `SceneAudio` to the scene to hear it.
  - `emitter.play('explosion')`, `stop(fade)`, `isPlaying`, `onEnded`, `playBuffer`, `connectSource`, `getFilter`; each `play` returns an `AudioVoice` to change or stop only that one.
  - `Sound`: `playAt`, `play`, `preload`, `setVolume('music', 0.4)`, `muted`, `unlocked` / `onUnlocked` (browsers allow sound after a click or key), and for hosts `hold` / `release` and `setScene`.
  - Filters are an ordered list: `LowPassFilter`, `HighPassFilter`, `BandPassFilter`, `EchoFilter`, `ReverbFilter`, `DistortionFilter`, and `audioFilterPreset('telephone' | 'radio' | 'underwater' | 'behindWall' | 'cave')`. Projects make their own by extending `AudioFilter` (registered with the new `ClassType.AudioFilter`); a saved filter whose class is missing keeps its data. `FilterChain` runs a list in any Web Audio graph.
  - 32 sounds are heard at once (`SceneAudio.maxVoices`); the quietest and the ones out of reach go on silently and come back at the right point. Files load through the resource loader, once each (`ClipLibrary`).
- `AudioEngine`: `context`, `masterVolume` and `compressor` options, `getBus`, and `setMixInsert` for an effect over the whole mix. Volume changes no longer click.
- `ResourceManager.loadImage(uri)`: an image through the same loaders as textures (built-in, inside a model, or the host's).

### Fixed

- Terrain layers with their own images load them through the resource loader, so `asset://` URIs work there as on any material. An image that arrives after the layers changed is dropped.

## 6.11.0 (2026-12-15)

### Added

- **Packed meshes and shared GPU buffers** (for baked props from the editor).
  - `PackedMeshData.fromInterleaved(vertices, indices, layout?)`: a mesh drawn straight from an interleaved `Float32Array` and `Uint16Array`/`Uint32Array` indices (views into a file are fine), no `vec3` per vertex and no conversion at upload. `PROP_VERTEX_LAYOUT` is the props' format: position, normal, uv, then a vec4 `a_extra` (tint, wind level, wind phase, AO). The bounding sphere is worked out once.
  - `MeshData.sharesBuffers`: every renderer drawing the mesh uses one set of GPU buffers per context (`src/core/render/mesh-buffers.ts`: `sharedMeshBuffers`, `releaseSharedBuffers`, `sharedBufferStats`); `Shader.destroy` leaves them. Packed meshes always share.
  - `MeshData.indexCount`; `RendererBehaviour.indexCount` reads it.
  - `Shader.bindBuffers` binds interleaved attributes with their stride and offsets, and `a_extra`; the shadow pass reads the position with the stride.

- **Prop shader variants**: `InstancedMeshRendererBehaviour.prop` compiles LitShader with `PROP` (per-vertex tint, baked AO, and with `wind` a sway by each vertex's wind level and phase instead of the uv's v²), and `alphaCutoff` above 0 with `ALPHA_CUT` (texels with less alpha are discarded and the rest drawn opaque). The shadow pass draws cut-out casters with their texture too (`RendererBehaviour.alphaCut`, a new `INSTANCED + ALPHA_CUT` caster program).

- **Baked props** (`src/props/`): `readPropBin` reads the editor's `.prop.bin` (a copy of the editor's reader: header JSON, interleaved vertices, indices, the atlas PNG). `propSetFromBin` / `loadPropSet` make a `PropSet`: packed meshes by variant and level of detail viewing the file's bytes (`propMesh(set, variant, lod)`, a missing level falls back to a finer one), the atlas as a texture (not flipped, clamped) on a shared white `LitMaterial`, and the header (footprint, collision, wind, shadows, doubleSided, alphaCutoff, lod distances; `propLodAt`). `Resources.for(gl).getProp(uri)` loads each file once through the resource loader (`ResourceManager.props`).

- **Normal maps on baked props**: a `.prop.bin` may hold a second image, `textures.normal` (tangent space, green up, same uvs as the albedo). `loadPropSet` puts it on the material (`PropSet.normal`), and `InstancedMeshRendererBehaviour.propNormalMap` compiles `PROP_NORMAL`: the tangent frame comes from screen derivatives, so the vertex format is unchanged and older files draw as before.

- **Terrain libraries of props** (`src/terrain/terrain-prop-entries.ts`, `terrain-prop-tiles.ts`): `TerrainVegetationBehaviour`, `TerrainGrassBehaviour`, `TerrainPebblesBehaviour` and `TerrainOutcropsBehaviour` take `entries: TerrainPropEntry[]` (`{ asset, weight, layers, heights?, slope?, size, enabled }`, saved with the scene by reference to the `.prop.bin`). When any entry is enabled it replaces the behaviour's built-in look; an empty library keeps it (older scenes). `builtin:pine`, `builtin:broadleaf`, `builtin:<grass kind>`, `builtin:pebble` and `builtin:outcrop` name the built-in looks as entries.
  - Each entry grows on its own layers (`[]`: the behaviour's own), heights and slope (`entryFit`), picked by fit × weight (`pickEntry`); the layer cover is read once per candidate. Grass and stones: `entryTile` / `splitVariants`.
  - Props load through `Resources.getProp` (`PropLibrary`); the chunks or tiles are built again as they arrive. A prop that fails to load is left out with a warning.
  - Drawn with the PROP shader variant, one renderer per chunk or tile × entry × variant sharing the prop's GPU meshes (`makePropDraw`); the level of detail is chosen per chunk or tile by its distance (`setPropLod`). Outcrop props use level 0.
  - An entry's `size` multiplies a size in metres per category, as it multiplies the built-in look's own: props are baked in prop units (a tree 1 high, a model 1 across), so a prop tree is `PROP_METRES.tree` (9 m) high at size 1, a grass prop as high as the behaviour's `height`, a stone prop and the built-in stones `PROP_METRES.stone` (0.25 m) across (`propUnit`, `scaledEntry`); outcrop props follow the rocks' own width.
  - Trees from props push out by their footprint's trunk radius; `TerrainVegetationBehaviour.wind` sways props baked with wind.

- **Stones that collide**: stones from props whose header collision is a sphere, at least `collision.minSize` across, get static sphere colliders (radius × the instance's scale) in `PhysicsWorld.main`, on the pebble tiles near enough to be drawn whole; they go with the tile (`TerrainPebblesBehaviour.colliders`, `stoneSpheres`).

### Changed

- Trees, grass and pebbles upload each mesh once and share it between every chunk or tile (before, each renderer uploaded its own copy).

## 6.10.2 (2026-12-13)

### Docs

- `npm run build-docs` builds the TypeDoc API reference into `docs/` again, from `typedoc.json` (TypeDoc 0.28 no longer takes `--navigationLinks` on the command line). The Knowledge Viewer moved to `docs/knowledge/`: every TypeDoc page links to it in the toolbar, and `scripts/docs-postbuild.mjs` adds a banner to `docs/index.html` and removes stale viewer bundles.
- Updated `.agents/knowledge/` docs and Knowledge Viewer bundle in `docs/knowledge/`.
- README: new Documentation section (Knowledge Viewer, API reference, editor docs), plus guides and internals for prefabs, audio, terrain biomes, caves, plant painting, stones/outcrops/erosion rules, model collider/scale options and `Camera.isMain`.

## 6.10.1 (2026-12-12)

### Fixed

- Audio voices (`voice-factory.ts`) disconnect every node they created when they end, so long sessions no longer pile up connected oscillators, filters and gains.
- Envelope clicks: the release ramps down to exactly 0 and the source stops just after it, and attack/sustain/release times never overlap even for very short notes (`computeEnvelopeTiming`), so notes no longer pop when they end.
- `SequencerClock` schedules its first lookahead window as soon as it starts (no lag waiting for the worker's first tick), skips stale ticks after the page was throttled instead of playing them all at once, and works where `Worker` is not available.

## 6.10.0 (2026-12-01)

### Added

- **Prefabs** (`src/prefab/`): a tree of entities saved on its own (`PrefabData`: `type: 'Prefab'`, `version`, `name`, `root`, `objects` as in a scene, `textureMaps`, optional `source`) and placed in scenes as many times as needed.
  - `prefabFromEntity(root, { name?, source? })` saves an entity and its children (not transient ones, not the root's parent). `entitySubtree`, `isPrefabData`, `PREFAB_VERSION`.
  - `instantiatePrefab(gl, scene, data, { parent?, name?, prefabUri? })` loads the textures, builds the entities and adds them. Every entity, transform and behaviour gets a new uuid and the references follow (`remapPrefabIds`: parents, `boneIds`, any field holding one of those ids), so copies never share ids or bones.
  - `modelToPrefab(gl, modelUri, { name?, scale?, collider?, resolveImage?, textureMap?, sha256? })` imports a model file as a prefab and reports `missingTextures`, `meshCount`, `materialCount`, `clipCount`. The import settings and the model's hash are kept in `source`, so it can be re-imported the same way.
  - `SceneEntity.prefabUri`: set on the root of a placed prefab (saved with the scene).
  - **Linked instances.** `instantiatePrefab(..., { prefabUri })` keeps on the root the id map (`prefabIds`, prefab id → scene id) and the prefab's hash (`prefabHash`, `prefabContentHash`). `isPrefabInstance`, `prefabInstanceRoot`.
  - **Overrides** (`PrefabOverrideSet`: changed values by property path, added and removed entities and behaviours; `computeOverrides`, `applyOverrides`, `overrideCount`): `instanceOverrides(root, prefab)` works them out; `updateInstanceOverrides` stores them on the root (`prefabOverrides`, saved with the scene) before saving.
  - `refreshPrefabInstance(gl, scene, root, prefab, { previous?, keep? })` rebuilds an instance from a newer prefab keeping its ids, place in the scene and overrides (`keep: 'rootTransform'` reverts to the prefab). `refreshPrefabInstances(gl, scene, loadPrefab)` does it for every instance whose prefab changed.
  - `prefabFromInstance(root, prefab)`: the prefab with an instance's changes applied ("Apply to prefab"), with the prefab's ids, root transform and source.
  - `instantiatePrefab` options `keepIds` (edit the prefab itself), `ids` and `overrides`.
- `MeshRendererBehaviour.meshUri` (`<model>#mesh/<n>`): the mesh is read from the model file and not saved in the scene (`serializesMesh` is false), like skinned meshes already were. `whenMeshLoaded()`.
- `instantiateModel` options `scale` (times the file's unit scale) and `collider` (`'none' | 'box' | 'convexHull'`, fitted to the model in its bind pose: `fitCollider`); it now returns `missingTextures`, `meshCount`, `materialCount` and `clipCount` too (`InstantiatedModel`).
- `Camera.isMain` (saved with the scene) and `Camera.findMain(entities)`: the camera a scene's game looks through (the active one marked main, else the first active one that draws to the screen). Editors use it for a game view.
- `textureMapsOf(renderers)`: the textures a set of renderers uses, as a scene's `textureMaps`.

### Changed

- `instantiateModel` gives static meshes a `meshUri`: **placing a model no longer copies its vertices into the scene** (scenes with static models were megabytes larger each time one was placed). Scenes saved before still load.

### Fixed

- The editor picking shader (`entity-picker.frag`) writes the entity index as a 24-bit number in red, green and blue (it was red only, so indices past 255 all read as 255).

- A lit material's specular, roughness, AO and emissive maps were saved but never read back: after saving and opening a scene (models' embedded textures included) they were lost. `LitShader` now restores them, and no longer saves the built-in white/black that fills empty slots.
- Overrides of linked instances leave out bones an Animator poses (their transforms change by themselves).
- Saving a scene (or a prefab) while a skinned mesh, or a mesh from a model file, was still loading threw an error: renderers save their mesh only when they have one and it is theirs to save.

## 6.9.0 (2026-11-30)

### Added

- Terrain height noise and biomes (`terrain-biomes.ts`): a large noise (`scale` m across) is added to the relief as `offset` + noise × `height` (never clamped), and the biomes only read it, from its lowest (0) to its highest (1) regions, to pick where each one is. Biomes never change the height: each one gives the layers its rules may place (`layers`) and tree and grass density (`trees`, `grass`). Up to 4 (`MAX_BIOMES`). `BiomeOptions` (`scale`, `height`, `offset`, `blend`, `spread`, `biomes`), `defaultBiomes`, `makeBiome`, `biomeWeightsFromBase`, `softNoise`, `baseValue`, `biomeField`, `packBiomeLayers`, `readBiomeOptions`, `cloneBiomeOptions`, `biomeCover`.
- `ReliefFieldOptions.biomes`, and `reliefField(options, area, image, overrides)`, which returns the height and the biomes' weights (`heightField` is its height). Warp and island still apply; with nothing to add, the height is the relief's exactly.
- Per-chunk biomes: `TerrainChunkData.biome` (saved as `SavedTerrainChunk.biome`) fills the chunk and fades out `spread` m into its neighbours, in the layers and the plants (not the height). `TerrainGrid.biomeOverrides`, `applyBiomeOverrides`.
- `TerrainBehaviour.refreshBiomes` (run in `update`), `setChunkBiome`, `biomeWeightsAt`, `plantDensityAt`, `hasBiomes`, `biomesChanged`. Each chunk gets a 17×17 biome map (`biomeMap`, `biomeVersion`, not saved), and the material gets `biomeLayers` (not saved).
- terrain.frag: `u_biomeMap` (texture unit 11) and `u_layerBiome`; a layer's rule cover is scaled by how much the biomes there allow it. `terrainAutoWeights` takes the same two optional arguments.

- Plant painting for stones and rocks: `PlantChannel` is now `'trees' | 'grass' | 'stones' | 'rocks'` (`PLANT_CHANNELS` 4, `PLANT_CHANNEL_NAMES`), for behaviours that place stones or rock outcrops where they are painted. `plantDensityAt` takes stones by the biomes' grass and rocks by their trees. Two-channel masks from older saves load as before (`OLD_PLANT_CHANNELS`).
- `TerrainShader` keeps the `INSTANCED` define, so an `InstancedMeshRendererBehaviour` can draw instances with it (in cave mode: rock in the terrain's own layers).

- `TerrainPebblesBehaviour`: small stones near the camera in 16 m tiles, on their layers (`stonyLayers`), gentle ground and where painted ('stones' plant channel; `autoFill`). `pebbleTile`, `DEFAULT_PEBBLES`, `STONES_CHANNEL`. Rock meshes: `icosphere`, `rockMesh`, `rockVariants`, `DEFAULT_ROCK`, `RockShape`.
- `TerrainOutcropsBehaviour`: big rocky crags near the camera (128 m tiles within `radius`), where painted ('rocks' plant channel), and by slope, height, layers and biomes with `autoFill`. Instances of `outcropMeshes`, drawn with `TerrainShader` in cave mode, with shadows. `outcropRocks`, `outcropInstances`, `DEFAULT_OUTCROPS`, `ROCKS_CHANNEL`.
- `TerrainErosionBehaviour`: erosion settings saved with the scene, applied on demand, after Generate or on grown chunks. Water drops and thermal sliding (`thermalErosion`), limited by slope, height, layer and biome rules (`ruleWeight`), blended so rule edges and chunk borders stay smooth (`erodeByRules`).
- The three are registered in `DependencyManager` (Behaviours/Terrain), so scenes save and load them.

### Changed

- Trees and grass grow by `biomeCover` (the layers' weights × the biome's density), and a change to a chunk's biome map scatters them again.

### Fixed

- Terrains vanished after a change of quality (triplanar) or a new cave: the first chunk compiling the new shader variant deleted the program it had been using, which every other chunk of that variant shares (and which stayed cached for the next switch back). `TerrainShader` now marks its programs shared (`Shader.usesSharedProgram` is protected), so compiling or destroying one never deletes them.

## 6.8.1 (2026-11-29)

### Changed

- Documentation in `_docs/` for `InstancedMeshRendererBehaviour`, `EngineQuality`, the instancing utilities, the cave draft and cave geometry, erosion, grass, chunk growing, scatter, terrain shapes and vegetation.

## 6.8.0 (2026-11-29)

### Added

- Painted plants: trees and grass can be painted in or out by hand over what the layers give. `TerrainChunkData.plants` (two bytes per splat texel, trees then grass; 128 leaves it to the layers, 0 none, 255 as if the ground suited them fully; null while nothing is painted) and `plantsVersion`; `paintPlants` (`draw`, `erase`, `restore`), `paintedFit`, `TerrainGrid.plantsAt`; the stroke kind `'plants'` for undo. Painted-in trees ignore the layers and the woods' noise but still keep to each species' heights and slopes.
- `TerrainBehaviour.paintPlantsAt`, `clearPlants(channel?)` (one undo step) and `hasPaintedPlants`. The painted plants are saved with the chunks (`SavedTerrainChunk.plants`).
- `TerrainBehaviour.relief`: the relief the ground was generated with, saved with the scene, so an editor can show it again and new chunks can carry it on.
- `TerrainVegetationBehaviour.autoFill` and `TerrainGrassBehaviour.autoFill` (true by default, as before): off, trees or grass grow only where they are painted in. The `fill` option of `scatter` and `grassTile` does the same.

### Changed

- The grass presets and the default tree species have English names: Meadow, Dry, Moss, Rushes, Autumn; Pine, Broadleaf.
- A new README: features, install, a quick start, concepts, guides with examples (behaviours, input, lights, physics, terrain, models, resources, saving scenes), screenshots, and the internals that were there before.
- The playground's texts are in English, and its scene ids are `lights`, `physics` and `terrain`.
- `package.json` has a description, keywords, `repository` and `homepage`, so the npm page links to GitHub and shows the README's images.

## 6.7.0 (2026-11-29)

### Added

- A playground (`npm run playground`) with demo scenes for lights, physics and terrain. It runs the engine from `src/` with live reload, so changes can be tried without another project. It is not part of the npm package.
- `matrixRotation(out, m)`: the rotation of a transform matrix, correct for any scale.

### Fixed

- `Transform.worldRotationQuat` was wrong for entities scaled differently on each axis, and its quaternion was not even unit length. gl-matrix 3.4's `mat4.getRotation` caused this. Physics took its body rotations from it, so a non-uniformly scaled box that was rotated got the wrong pose, and a kinematic one stopped following its entity.
- Meshes drawn with a shader other than `LitShader` (`UnlitShader`, custom shaders) were never drawn. Their `u_worldMatrix` was never set, so it stayed zero.
- `UnlitShader` set its colour and texture after an `await`, so they arrived after the draw. Without a `mainTex`, it sampled whatever was bound to unit 0, often the render target (a GL feedback loop). It now sets everything as it draws, and uses a white texture until `mainTex` is loaded.

## 6.6.0 (2026-11-29)

### Added

- `EngineQuality`: the engine's level of detail in one place.
  - `EngineQuality.host` (`QualityOverrides`) is a host's layer on top of the scene's settings (an editor's preview, a game's options menu), never saved. Multipliers where the scene has a number (render scale, shadow distance, terrain LOD bias, grass radius and density, tree density), replacements where it has a choice (dynamic resolution, shadows on/off, shadow map size and filter, spot and point shadows, terrain detail distance, triplanar, tree shadows). Every change applies on the next frame; grass and trees are rebuilt a tile or a chunk at a time (`perFrame`), and triplanar compiles its variant once.
  - `QUALITY_PRESETS` holds every preset in full (`pipeline` and `terrain` parts), so an editor can tell which one the settings match. High is the engine's defaults.
- `RenderQuality.Ultra`: High with shadows to 120 m, the terrain in full detail to 400 m, LOD bias 1.5, and denser grass further out (90 m).
- `RenderPipelineSettings.terrainDetailDistance` (default 150 m, saved with the scene): beyond it terrains are drawn without normal maps (their smallest mip stands in), triplanar sides and the fine octave of the rules' noise. They fade out over the last 30% of the distance. Scenes saved before load with 150.
- `Scene.applyQuality(q)` sets a preset on the render pipeline and on every terrain, grass and trees behaviour (`applyTerrainQuality`). `RenderPipelineSettings.applyQuality` now returns the preset's terrain part; `applyPipelineQuality` / `pipelineQuality` set and read the pipeline's part.
- A terrain's triplanar and its trees' `castShadows` now apply live (before, only to chunks or trees built afterwards).

### Changed

- `RenderPipelineSettings.applyQuality` also sets `shadowsEnabled`, `shadowDistance` (Low 40 m, Medium 50 m) and `terrainDetailDistance` (Low 60 m, Medium 100 m), so games that call it on Low draw less.
- Terrain: only chunks with caves near them get the cave cut (the `CAVE_CUT` variant of terrain.frag). Its `discard` turned off the GPU's early depth test for every chunk, so ground hidden behind other ground was shaded in full; terrains filling the view are much cheaper on the GPU.
- terrain.frag samples only the layers that can reach the height blend: a layer more than twice the blend depth under the strongest is skipped (the picture does not change).
- `TerrainBehaviour.refreshCaves`, which runs every update, returns at once while the caves and the chunks' heights and holes have not changed (a sum over them, with no allocation) instead of writing every cave out as JSON each frame. `sync` skips its search for removed chunks when there are as many chunk entities as chunks.

### Deprecated

- `RenderPipeline.hostScale`, `RenderPipeline.hostDynamicResolution` and `TerrainShader.detailDistance`: aliases of `EngineQuality.host.renderScale`, `.dynamicResolution` and `.terrainDetailDistance`, kept for one release.

## 6.5.0 (2026-11-28)

### Added

- `RigidBodyBehaviour` and `ColliderBehaviour` are registered (`Behaviours/Physics`), so editors can add them and scenes load them.

### Fixed

- Saving physics with a scene: a collider keeps its `shape` and `offset`, which are lists that the automatic saving left out, and both behaviours keep `active` and `uuid`.
- `PhysicsWorld.destroy()` can be called twice: a scene destroyed again no longer frees the backend world twice (Rapier threw).
- Physics behaviours in a scene that is being edited (not running) no longer warn that there is no `PhysicsWorld`. They join one when the scene runs.

## 6.4.0 (2026-11-28)

### Fixed

- `TerrainGrassBehaviour` and `TerrainVegetationBehaviour` are now saved with the scene. Before, only their class was kept, and their numbers were lost on load. The grass also keeps its `kinds`, `layers` and `wind`, which the automatic saving leaves out because they are lists.

### Added

- Holes in the terrain, the first step towards caves:
  - The data: `TerrainChunkData.holes` (one byte per cell, null when the chunk has none), `holeVersion`, `isHole`, `holeAtLocal`, `setHole`, `setHoles` and `TerrainGrid.holeAt`. A change to the holes also raises `heightVersion`, so colliders, trees and grass follow.
  - The brush: `cutHoles` and `TerrainBehaviour.holesAt`, `holeAt` and `clearHoles`.
  - Undo: strokes of kind `'holes'` (`StrokeKind`).
  - Drawing: `chunkIndices(n, lod, holes)` leaves hole cells and the skirt beside them out. Far away, a cell is left out only when all of it is a hole.
  - Physics: a chunk with holes collides as a trimesh (`chunkCollisionMesh`), because Rapier heightfields cannot have holes.
  - Plants: `scatter`, `grassTile` and `layerWeightsAt` grow nothing in holes.
  - Saving: `SavedTerrainChunk.holes` stores one bit per cell (`packHoleBits` / `unpackHoleBits`).
- Caves (`terrain-cave.ts`):
  - A cave is a graph (`TerrainCave`): nodes with a radius, and edges that are capsules between nodes, joined with a smooth union (`caveDistance`). `pitCave` and `caveBounds` work on it.
  - From that one shape come the holes (`caveHoles`: open cells, 1, and edge cells, 2) and the cave's mesh (`caveMesh`, surface nets clipped by the ground, with normals facing the air).
  - `TerrainBehaviour.caves`, `addCave`/`removeCave` (undone), `addPit`, `addTunnel` (between two points, each at its own height), `extendCave`/`caveEndAt` (carry a tunnel on from a node), `caveAt`, `saveCaves`/`loadCaves` (also kept in the scene JSON) and `refreshCaves`.
  - `applyCave(next, replaces)` puts an edited or joined cave in place of others as one undo step. `CaveNode.kind` (`entrance`, `tunnel`, `chamber`, or `path` for editor bend points) is kept and saved but does not change the shape.
  - Tunnels are an arch on a flat floor, wider than tall (`CAVE_SQUASH` 1.35, also in terrain.frag).
  - Rough caves also have bumps at their mouths (`mouthRoughness`, `MOUTH_SCALE`), at two scales, moving the mouth by 0.3 to 0.65 of the narrowest radius. The bumps use the same integer-hash noise in `caveDistance` and in terrain.frag, so the holes and the shader's cut agree. The shader's cut is evaluated in terrain space (`TerrainShader.terrainMatrix`).
  - In caves, `caveDarkness` (now 0.9) dims only the sky's light (ambient and directional). Point and spot lights carried in, such as a lantern, light the walls in full.
  - Tunnels have a flat floor (`CAVE_FLOOR`, also in the shader). `TerrainCave.rough`/`seed` add bumps to the walls; the bumps fade out near the ground, so the mouth stays exact.
  - The holes, the mesh and the trimesh collider are made again only when a cave or the ground over it changes (`groundChecksum`), never per frame.
  - Drawing: the mesh uses `TerrainShader` with `cave` (the `CAVE` define): the terrain's rules near the mouth, rock walls and an earth floor deeper (`caveLayers`), darker with depth (`caveDarkDepth`, `caveDarkness`).
  - Chunk shaders get the caves near them (`caveShapes`, up to `MAX_CAVE_SHAPES`) and cut their air out of edge cells per pixel, so the mouth is round.
- `terrain-cave-draft.ts`: a cave editor's draft, shared by any editor. Nodes are kept as world x, z plus a depth below the ground. It provides `emptyCaveDraft`, `addCaveNode`, `removeCaveNode`, `setCaveNodeKind`, `linkCaveDraft`, `draftToCave` and `caveToDraft`. `cavePathBetween` makes tunnels follow the ground with `CAVE_MIN_COVER` of rock and wind, and editing a cave again folds those path nodes back.
- `TerrainHistory.saveValue` (`HistoryValue`): a stroke can also undo values outside the chunks.
- `TerrainChunkData.isOpen`: holes are open (1) or edges (2). The mesh leaves out only open cells; the collider leaves out both (a cave's mesh carries the ground at its rim), and plants avoid both.
- `TerrainBehaviour.heightAt(x, z, throughHoles)` returns undefined over a hole unless `throughHoles` is set. `raycast(..., overHoles)` goes down through holes unless `overHoles` is set.

## 6.3.0 (2026-11-28)

### Added

- Kinds of grass: `GrassKind` (a tuft's shape, its size, colour, darker foot and tip colour, its share), `TerrainGrassBehaviour.kinds` mixed in patches (`patches`, `splitGrass`), `GRASS_PRESETS` (Prado, Seca, Musgo, Juncos, Outono). `grassTuft` takes `GrassTuftOptions` (blades, segments, spread, lean, droop, blade width, height variation); `grassTuft(blades, segments, seed)` still works.
- `InstancedMeshRendererBehaviour.tipColor`: with `tipShade`, the colour the tips turn towards.
- `Shader.shareProgram`: shaders with the same sources and defines share one compiled program. Grass tiles and plants use it, so each kind is compiled once instead of once per tile or chunk.

## 6.2.0 (2026-11-28)

### Added

- Instancing: `InstancedMeshRendererBehaviour` (one mesh drawn many times in one call, `setInstances`, `drawCount`, culled by the sphere around all its instances), `packInstance` / `instanceBounds` / `bindInstances`, the `INSTANCED`, `WIND` and `GRASS` shader defines in `default.vert`, `default-lit.frag` and `shadow-caster.vert`; instanced meshes cast shadows. `RendererBehaviour.issueDraw` is the draw call itself, for renderers that draw differently.
- Grass: `TerrainGrassBehaviour` (tufts near the camera in tiles, thinning with distance, swaying in the wind, where the grass layers are), `grassTuft`, `grassTile`, `grassFalloff`.

### Changed

- `TerrainVegetationBehaviour` draws its plants as instances (each a little lighter or darker) instead of merged meshes: chunks are built again quicker and use less memory.

## 6.1.0 (2026-11-28)

### Added

- Terrain shaping, in terrain space and on `TerrainBehaviour` in world space: `ramp` / `rampAt` (a straight slope between two points with soft edges), `terrace` / `terraceAt` (flat steps), `stamp` / `stampAt` (hill, crater, plateau, volcano; `stampProfile`), `erode` / `erodeAt` (droplet erosion on a copy of the heights, `EROSION`). `rampAt` and `stampAt` are one undo step each, or join an open stroke.
- Relief: `heightField` (the fractal relief or a grey image as a height function, with `warp` and `island` in `ReliefFieldOptions`), `generateFrom`, `gridArea`, `sampleField`, `smoothHeightmap`. `generateRelief` takes the new options and gives the same relief as before without them.
- Growing: `fillChunk` and `TerrainBehaviour.growChunk` (a new chunk from a height function, meeting the ground it touches exactly).
- `TerrainBehaviour.layerWeightsAt`: each layer's weight at a point, the painting over the rules.
- Vegetation: `scatter` / `speciesFit` (`terrain-scatter.ts`), `TerrainVegetationBehaviour` (species per chunk, built again when a chunk changes, `pushOut` for trunks), `defaultTrees`, `treeParts`, `mergePlaced`.

### Fixed

- `TerrainBehaviour.loadChunks` over chunks already drawn left their renderers drawing the old chunks; their entities are now made again.
- The npm package leaves out the tests (and their 48 MB of fixtures), the API site and the screenshots: about 1 MB instead of 34 MB.

## 6.0.0 (2026-11-24)

### Added

- Terrain (`src/terrain`, see the README and the "Omega Terreno: plano" doc):
  - `TerrainBehaviour`: a grid of height chunks (`TerrainGrid`, shared borders, 16-bit heights saved with the scene), drawn by transient child entities with `TerrainChunkRenderer` (vertex buffers from the heights, four levels of detail by distance, skirts); `heightAt`, `normalAt`, `raycast` in world space; a heightfield collider per chunk when there is a `PhysicsWorld`.
  - `TerrainMaterial` + `TerrainShader` (`terrain.frag`): up to 8 layers placed by height and slope rules with noisy edges, the painted splat on top, blending by texture height, triplanar on steep slopes, large-scale variation; one shared program per context. Ground textures made in code (`groundTexture`: grass, dirt, rock, snow, sand, gravel) or images.
  - Editing: `sculpt` / `sculptAt` (raise, lower, smooth, flatten, noise), `paint` / `paintAt`, `TerrainHistory` (undo and redo of strokes), `bakeRules`, `clearPainting`, `showBrush` (a ring drawn on the ground), `generateRelief` (`Noise2D`, seeded), heightmaps in and out (`exportHeightmap`, `importHeightmap`, .r16 and 8-bit grey).
- `TextureArray` (WebGL2 2D texture arrays, with mipmaps and anisotropy).
- `ColliderShape` `heightfield` (fixed bodies), mapped to Rapier's heightfield with the same cell diagonals as the terrain.
- `SceneEntity.transient`: entities made at run time by another entity's behaviour, left out of the saved scene.
- `RendererBehaviour.indexCount`: how many indices a draw (and its shadow) uses.
- `calculateLitColorWithNormal` in `light.frag`, for shaders that work out their own normal.

- Physics module (`src/physics`), with Omega's own API and the engine behind it swappable:
  - `PhysicsWorld`: gravity, fixed steps (1/60 s by default, at most 5 per frame) with interpolated drawing, `raycast`, contact events (`onContact`) and contact forces (`onContactForce`), `onBeforeStep` for custom forces on the fixed timestep, `timeScale` for slow motion, `stepOnce()` for tests and replays. Add it to a scene with `scene.addBehaviour(world)` to step it every frame, or call `step(elapsed)`.
  - `RigidBodyBehaviour`: dynamic, kinematic (follows its entity's transform) or fixed; mass, damping, CCD, gravity scale, sleeping; velocities, impulses, forces, `teleport`.
  - `ColliderBehaviour`: sphere, box, capsule, cylinder, convex hull and triangle mesh shapes, scaled by the entity; friction, restitution, density or mass, sensors, per-collider `onContact`. Colliders on child entities join the parent's body (compound bodies); with no body they are fixed.
  - `PhysicsBackend` / `PhysicsBackendWorld`: the interface a physics engine implements. `RapierBackend` wraps Rapier 3D (`@dimforge/rapier3d-compat`, an optional peer dependency): the game passes the module in (`await RapierBackend.load(RAPIER)`), so the engine never loads the WebAssembly itself.
- `Pointer`: touch, pen and mouse input through pointer events (several pointers, a short position history, `velocity()` for swipes, `onDown` / `onMove` / `onUp`). The canvas gets `touch-action: none`.
- `LathePrimitive`: a surface of revolution from a [radius, height] profile (smooth normals, UV v along the profile, optional partial sweep).
- The games made to try the engine out (bowling, golf, platformer, drift) live in their own repository, [omega-games](https://github.com/tugapse/omega-games), played at https://tugapse.github.io/omega-games/; `docs/games/` here only sends the old links there.

### Fixed

- `Animator`: clips added in code with `addClip` were dropped when the animator initialised again (for example when its entity was added to a scene), since loading `clipUris` replaced the list.

## 5.0.0 (2026-11-21)

### Added

- Render to texture: a camera with `targetTexture` set (plus `targetWidth` / `targetHeight`, 512² by default) draws into the render texture `rendertexture://<name>` every frame, before the main camera draws to the canvas. Materials use it like any texture (a minimap, a mirror, a security camera). The main camera always draws to the canvas.
- `RenderTexture` (two colour targets swapped after each render, so an object showing the texture inside that camera's own view never reads the target being drawn), `ResourceManager.getRenderTexture(name)`, `renderTextureUri` / `isRenderTextureUri`, `Camera.refreshMatrices()`.
- Skinned meshes and animation (first version, see the skinned mesh plan):
  - `parseFbx` reads FBX 7.x files, binary or ASCII (`readAsciiFbx`, embedded textures in base64), as Mixamo exports them: node tree, meshes with up to 4 skin weights per vertex, inverse bind matrices (from `TransformLink` and the BindPose), materials with their embedded textures, and animations resampled at 30 fps. FBX 6.x files are refused with a message.
  - `parseCollada` reads COLLADA 1.4 (.dae) files, as Mixamo exports them: node tree (matrix or translate/rotate/scale), one mesh per primitive list (so per material), skins with bind shape and inverse bind matrices, phong/lambert materials (normal maps from `<bump>` or FCOLLADA `<displacement>`), and baked matrix animations split into translation/rotation/scale. Images are separate files: `ModelImage.path`, resolved by `instantiateModel`'s `resolveImage` option. Comes with a small `parseXml` (no DOM needed).
  - `SkinnedMeshRendererBehaviour` draws a mesh from a model file (`meshUri`, `skinUri`) deformed by bone entities (`boneIds`). The mesh is never saved in the scene. Joint matrices go in an RGBA32F texture, so there is no bone limit; shadows follow the pose.
  - `Animator`: `play`, `crossFade`, `stop`, `speed`, `loop`, `time`, `onFinished` / `onLoop`, `playInEditor`, `inPlace` (the root bone keeps its horizontal position, for Mixamo animations that move the hips). Clips (`clipUris`, `<model>#anim/<n>`) find their bones by name (FBX `mixamorig:Hips` and COLLADA `mixamorig_Hips` count as the same), so a Mixamo animation downloaded "Without Skin" plays on the character.
  - `instantiateModel(gl, uri, { scene })` places a model as an entity tree; `ResourceManager.models` / `getModel`, `ResourceLoader.loadBinary`, textures from `<model>#image/<n>`.
  - `AnimationClip`, `sampleChannel` (STEP, LINEAR, CUBICSPLINE), `Shader.defines` / `Shader.withDefines`, `RendererBehaviour.beforeRender()`, `Transform.children`.
- `SunBehaviour` (day/night cycle driving the skybox: sky colours, clouds, stars, moon, shadow strength) and `RotateBehaviour` moved from the editor into the engine, so games and the demo page load them too. Before, a scene played outside the editor dropped them: no stars or clouds, only the skybox's flat colour.
- Performance settings for phones and weak GPUs (`RenderPipelineSettings`):
  - `renderScale` (0.25 to 2): the scene is drawn at that fraction of the canvas size and stretched in the final copy. `dynamicResolution` with `targetFrameRate` lowers it (down to half) while frames are slow and raises it again when there is room; `RenderPipeline.currentRenderScale` reports it.
  - `shadowMapSize` (`ShadowMapSize`: 1024, 2048, 4096; the atlas tiles scale with it), `shadowFilter` (`ShadowFilter`: 1, 4 or 16 PCF taps), `maxSpotShadows` (0 to 4), `maxPointShadows` (0 to 2: each costs 6 views).
  - `applyQuality(RenderQuality.Low | Medium | High)` sets them all; `RenderPipelineSettings.suggestedQuality(gl?)` picks Low on phones and tablets, also by the GPU's name (`isMobileGpu`: Mali, Adreno, PowerVR, Apple…), so a phone browser asking for the desktop site is still caught.
- Frustum culling: opaque and transparent entities outside the camera are not drawn, and each shadow view draws only the casters whose bounds reach into it. `RendererBehaviour.worldBounds()` (bounding sphere from the mesh; for a skinned mesh, from the posed bones and how far their vertices reach). `frustumPlanes`, `sphereInFrustum`, `localBoundingSphere`.
- Shadow cache (`cacheShadows`, on by default): a shadow view is redrawn only when its light matrix changed or a caster inside it moved, posed (`RendererBehaviour.deformationVersion`), appeared or disappeared. A still scene redraws nothing but the directional light's view when the camera moves. `ShadowAtlasPass.stats` counts views and draws per frame.
- Colour grading in the final copy: `RenderPipelineSettings.saturation` (0 to 2, default 1) after tone mapping, and `contrast` (0.5 to 2, default 1) around mid grey after the gamma.

### Fixed

- The skybox shader uses `highp`: with `mediump` (16-bit on phone GPUs) the stars were drawn as streaks.
- The shader noise hashes no longer use `sin()` ("hash without sine"): phone GPUs compute `sin()` of large arguments with little precision, which drew the clouds with bands and hard straight lines. The cloud seed was moved so the default sky keeps a similar look.
- The skybox no longer draws into the shadow maps.
- Shadow tiles are laid out in scene order: with a second camera (render to texture), lights sorted by distance swapped tiles every frame.
- `Transform` getters (`worldPosition`, `forward`, `right`, `up`, `modelMatrix`, …) recompute a changed transform first. Entities that are never drawn, like cameras and lights in edit mode, reported stale positions and directions, and `lookAt` right after moving aimed from the old position.
- `Transform.localRotation` (the saved angles) now matches the rotation after `lookAt`, `rotate` or any quaternion change. Before, a saved scene could reload with cameras, lights or rotated objects facing elsewhere. `toEuler` now uses the same order as `quat.fromEuler`, and `rotate` derives the angles from the quaternion instead of adding them.
- A child transform's own change was lost when its parent updated without moving.
- Point and spot lights now stop at their `range`: the light fades smoothly to 0 there (Frostbite/UE4 windowing) on top of the attenuation. Before, `range` only sized the shadow map, so every light reached the whole scene and coloured lights blended into each other.
- `CameraFlyBehaviour` takes its start yaw and pitch from the view direction, since one rotation has several Euler forms.

### Changed

- Meshes over 65 535 vertices use 32-bit indices (`Shader.indexType`); the renderer and the shadow pass draw with it.
- Meshes that come with normals (`MeshData.providedNormals`, set by the FBX parser) keep them instead of getting recalculated smooth normals.
- The scene is drawn in linear colour, unclamped: the lit, unlit and skybox shaders no longer gamma-encode or clamp each object. The final copy applies exposure, tone mapping and then the sRGB gamma once. Before, ACES and Reinhard worked on colours that were already gamma-encoded and clipped at 1, which washed scenes out and made HDR useless. Scenes with tone mapping `None` look the same as before.
- Shadow strength is per light: `Light.shadowStrength` (0 to 1, default 0.75). `RenderPipelineSettings.shadowStrength` and `ShadowAtlasPass.shadowstrength` are gone, and `packShadows(plan, enabled)` no longer takes a strength. `ShadowsBlock` has a `u_shadowExtra` array (x: strength) per shadow slot.
- Shadow biases are in shadow-map texels: `Light.shadowDepthBias` (default 0.5) moves the lookup toward the light and `Light.shadowNormalBias` (default 1) along the normal at grazing angles, both scaled by the texel's world size at that point. They replace `shadowBias` / `normalBias` (0.1 / 0.05 world units), which were up to 14 texels for spot lights and a few for point lights, so shadows started away from their objects (peter panning). `ShadowSlot` has `texelSize` and `perspective` instead of `orthoDepthRange`, and `ShadowsBlock`'s params are now texel size, perspective flag and first view; the biases go in `u_shadowExtra` (y, z).
- `RenderPipeline` draws each view (the canvas and each render texture) with its own scene and post targets. The shadow atlas is redrawn around each view's camera.

## 4.0.0 (2026-11-20)

### Breaking changes

- `EngineCache` is gone. Use `Resources.for(gl)` (a `ResourceManager` per WebGL context): `getTexture`, `getCubemap`, `getMesh`, `getShader`, or `textures.acquire()` for a handle you `release()`.
- The `assets/images/default/*.jpg` texture paths are gone. Use `BuiltinTextures` (`builtin://white|black|normal|missing`).
- `ShadowMapPass`, `ScreenBlitPass`, `PostProcessingPass` and `RendererBehaviour.createLightMatrices` are removed. They are replaced by `ShadowAtlasPass`, the pipeline's final copy and `PostEffect`.
- `IRenderPass.execute(scene, ctx?)` receives a `RenderContext` (frame data, target, source).
- The lit shader reads lights from `LightsBlock` and shadows from `ShadowsBlock` (uniform blocks at bindings 1 and 2). The old per-light uniforms (`u_numPointLights`, `u_pointLightPositions`, …), `u_lightMVPMatrix`, `u_shadowMap` and `v_lightSpacePosition` no longer exist.
- `RenderPipeline` saves only `settings` (`RenderPipelineSettings`) in the scene.
- `Light.shadowBias` and `normalBias` are in world units.

### Added

- Resources: shared in-flight loads, handles with reference counts, `trim()`, per-context stats, and a pluggable `ResourceLoader` (the editor's loads `asset://<id>`).
- Shaders are embedded in the package (`npm run embed-shaders`); the engine no longer fetches them from the host app.
- `RenderTarget`, `FullscreenProgram`, `FrameData`, `PostEffect` and `RetroEffect`.
- The scene renders into an off-screen target and is copied to the canvas with its depth. Hosts can keep drawing on top with correct occlusion.
- HDR scene colour (RGBA16F when available), tone mapping (None, Reinhard, ACES) and exposure.
- Shadows for spot and point lights in one 4096² atlas: 1 directional, 4 spot, 2 point (6 faces). The directional shadow follows the camera up to `shadowDistance` and snaps to texels.
- Lights get `castShadows`, `shadowBias`, `normalBias`; point and spot lights get `range`.
- `dist/omega-game-engine.d.ts`, a single-file typings bundle (`npm run build:types`).
- Tests with vitest (`npm test`).

### Fixed

- A texture that fails to load shows the magenta missing texture instead of aborting the scene, and keeps its URI.
- Scenes restore the parent/child hierarchy on load.
- `PlanePrimitive` is registered for scene loading.
- Spot light cone angles were used as radians; they are degrees.
- `Texture.create` no longer generates mipmaps for empty textures (`glGenerateMipmap: zero-size texture`).
- The retro post effect output solid red.
