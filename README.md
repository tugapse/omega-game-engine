# Omega Game Engine

A 3D and 2D game engine for the browser, written in TypeScript on WebGL2: scenes of entities and behaviours, a forward renderer with HDR, shadows and post-processing, skies, water and reflections, particles, sprites and tile maps, game interfaces, Rapier physics, large editable terrains with biomes, caves, vegetation and grass, animated glTF, FBX and COLLADA models, linked prefabs with overrides, Web Audio synthesis and sequencing, and scenes that save to JSON and load back.

**[Try it in the playground](https://tugapse.github.io/omega-game-engine/playground/)** · **[Read the guide](https://tugapse.github.io/omega-game-engine/guide/)** · **[Make a game in the Omega Editor](https://editor.omegagameengine.com)**, which runs in the browser and is built on this engine.

[![npm](https://img.shields.io/npm/v/omega-game-engine)](https://www.npmjs.com/package/omega-game-engine)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![WebGL2](https://img.shields.io/badge/WebGL-2.0-990000)
![license](https://img.shields.io/npm/l/omega-game-engine)

![The playground: the physics scene](media/playground.jpg)

| Lights | Physics | Terrain |
| :---: | :---: | :---: |
| ![Lights scene](media/lights.jpg) | ![Physics scene](media/physics.jpg) | ![Terrain scene](media/terrain.jpg) |

## Contents

- [Documentation](#documentation)
- [Features](#features)
- [Install](#install)
- [Quick start](#quick-start)
- [Concepts](#concepts)
- [Guide](#guide)
- [Playground](#playground)
- [Development](#development)
- [How it works](#how-it-works): [render pipeline](#render-pipeline), [terrain internals](#terrain-internals), [shaders](#shaders)

## Documentation

| | Link |
| :--- | :--- |
| **📖 Guide** | [tugapse.github.io/omega-game-engine/guide](https://tugapse.github.io/omega-game-engine/guide/): how to make a game with it, step by step, with examples that run |
| **🎮 Playground** | [tugapse.github.io/omega-game-engine/playground](https://tugapse.github.io/omega-game-engine/playground/): demo scenes that run in the browser, with their controls |
| **Knowledge Viewer** | [tugapse.github.io/omega-game-engine/knowledge](https://tugapse.github.io/omega-game-engine/knowledge/): the engine's code as an explorable 3D graph (folders, files and how they depend on each other) |
| **API reference** | [tugapse.github.io/omega-game-engine](https://tugapse.github.io/omega-game-engine/): TypeDoc pages for the engine's classes, behaviours and functions |
| **Editor docs** | [tugapse.github.io/omega-editor](https://tugapse.github.io/omega-editor/): the Omega editor built on this engine |

[![Knowledge Viewer: the engine's code as a graph](media/knowledge-viewer.jpg)](https://tugapse.github.io/omega-game-engine/knowledge/)

## Features

- **Scenes, entities and behaviours.** A `Scene` holds `SceneEntity` objects with a `Transform` (parents and children) and any number of `EntityBehaviour`s, the unit of game logic. `Camera.isMain` and `Camera.findMain` mark and locate a scene's main camera.
- **Rendering.**
  - A forward pipeline that works in linear light, with HDR targets, exposure, tone mapping (Reinhard, ACES), saturation and contrast.
  - Up to 10 spot lights and 2 point lights with shadows, besides the sun, all in one shadow atlas.
  - Smooth edges with FXAA or MSAA (`RenderPipelineSettings.antiAliasing`).
  - Camera render textures, instancing, fog, a skybox, and quality presets from Low to Ultra (`EngineQuality.host` for runtime overrides).
- **Post-processing.** A `PostProcessVolume` for the whole scene or for the cameras inside a box, blended over a distance: bloom, contact shadows, depth of field, automatic exposure, colour tables and more.
- **Particles.** `ParticleSystemBehaviour` for smoke, fire, sparks, rain or coins, as images or 3D models: values along curves, bursts, seven shapes, sprite sheets, light and shadow, soft edges, bouncing, trails, and particles that make others.
- **Materials.** Blinn-Phong `LitMaterial` with normal, specular, roughness, AO and emissive maps, reflections and cut-out alpha; unlit, colour and skybox materials. Shader graphs (`GraphMaterial`) bring your own surface and vertex code into the same lights, shadows and fog, and the shadow follows the moved vertices.
- **Sky and water.** A sky with sun, moon, stars and clouds (flat or volumetric), real air or a panorama, that lights the scene; a day cycle; water with waves, foam, refraction and a look of its own under it; reflection probes for rooms; cubemap files (`.cubemap`) made of six images, each on a named side.
- **2D.** Sprites and sprite animation, sorting layers, tile maps, filled shapes, 2D lights with shadows, and Rapier 2D physics.
- **Interface.** Canvases on the screen or in the world with panels, text, buttons, sliders, toggles, inputs, lists and layouts, used with mouse, touch, keys or gamepad. Text from any font, sharp at any size.
- **Physics.** `PhysicsWorld` on a swappable backend (`RapierBackend` over `@dimforge/rapier3d-compat`, `Rapier2DBackend` over `@dimforge/rapier2d-compat`).
  - Dynamic, fixed and kinematic bodies, with sphere, box, capsule, cylinder, convex hull, triangle mesh and heightfield colliders.
  - Raycasts, contact and force events, sensors and CCD.
- **Terrain.**
  - Chunked heightfields with four levels of detail, painted by up to 8 layers placed by height and slope rules or by hand, with up to 4 biomes and per-chunk biome overrides.
  - Sculpting, stamps, ramps, terraces, hydraulic and thermal erosion (manual or rule-based), with undo.
  - A relief generator, heightmap import and export, instanced forests, wind-blown grass, stones, rock outcrops, 4-channel plant painting, graph-based caves (surface nets), and heightfield/trimesh colliders.
- **Models and animation.** glTF 2.0 (`.gltf`, `.glb`), FBX 7.x and COLLADA meshes with skins and animation clips, and OBJ/MTL. `ModelInstantiator.instantiate` places one as a tree of entities with optional scale and fitted colliders (`box` or `convexHull`), keeping meshes referenced by `meshUri`; `Animator` plays, loops and cross-fades its clips, by name or through a controller with states and transitions; clips made of keys animate any field of an entity.
- **Prefabs.** Standalone entity trees (`Prefabs.fromEntity`, `Prefabs.fromModel`) instantiated with remapped UUIDs (`Prefabs.instantiate`). Linked instances track property and hierarchy overrides, refresh cleanly when the source prefab changes, and can apply changes back (`Prefabs.fromInstance`).
- **Input.** `Input` reads named actions, so a game asks for "jump" and not for a key: keyboard, mouse and gamepads, several players, action maps to switch between, and Nintendo Switch controllers over WebHID with motion and rumble.
- **Loading screens.** A scene shown while the next one gets its files, shaders and terrain ready behind it; `LoadingProgressBehaviour` shows how far it is.
- **Scripts for an editor.** Decorators such as `@range`, `@header` and `@tooltip` say how a field looks in an inspector; `@entity` and `@prefab` make it a reference.
- **Resources.** Per-context caches with shared loads and reference counting, a pluggable loader (for example `asset://` URIs in an editor), and built-in textures.
- **3D sound.** Emitters and a listener as behaviours, with distance, direction, cones, categories and filters (yours too); sounds out of reach or over the limit go on silently.
- **Audio.** Web Audio engine (`AudioEngine`) with master compression, sub-mix buses (`synth`, `sfx`, `music`), shared reverb and delay returns, click-free synthesized voices (`VoiceFactory`), and a Worker-backed `SequencerClock`.
- **Serialization.** Every entity, behaviour, material and render setting saves to JSON, and `SceneManager.loadScene` rebuilds the scene, parents included.
- **Also included:** primitives (cube, sphere, plane, quad, lathe), tweens and typed events (`Signal`).

## Install

```bash
npm install omega-game-engine
# only if you use physics:
npm install @dimforge/rapier3d-compat   # or rapier2d-compat for 2D
```

Rapier is an optional peer dependency: the engine runs without it, and `RapierBackend.load(RAPIER)` takes the module you import, so it is never bundled unless you use it. The engine depends on `gl-matrix` (vectors and matrices); install it too if you build vectors yourself.

## Quick start

A canvas, a camera, a light and a lit cube that turns:

```ts
import {
  Camera, CanvasViewport, Color, CubePrimitive, DefaultResourceLoader, DependencyManager, DirectionalLight, Engine, InputFrame, Light,
  LitMaterial, LitShader, Mesh, MeshData, MeshRendererBehaviour, Resources, RotateBehaviour, Scene, SceneEntity,
} from 'omega-game-engine';

const canvas = document.querySelector('canvas')!;
const gl = canvas.getContext('webgl2')!;

// Once per page: the classes saved scenes are made of, and how files are fetched.
new DependencyManager().registerDependencies();
Resources.setLoader(new DefaultResourceLoader(async (uri) => uri));

const engine = new Engine();
engine.initialize(canvas); // the mouse, the keyboard, the touches

const scene = new Scene();
scene.setGlRenderingContext(gl);

const camera = new Camera();
camera.transform.setLocalPosition(0, 2, 6);
camera.transform.lookAt([0, 0.5, 0]);
Camera.setMainCamera(camera);
scene.addEntity(camera);

const sun = new DirectionalLight('Sun');
sun.color = new Color(1, 0.95, 0.85, 1.2); // a light's alpha is its strength
sun.transform.setLocalRotation(50, -30, 0);
sun.castShadows = true;
scene.addEntity(sun);

const ambient = new Light('Ambient'); // a plain Light lights everything the same
ambient.color = new Color(0.4, 0.45, 0.55, 1);
scene.addEntity(ambient);

/** An entity that draws a shape in a colour. The other pages use it too. */
function addMesh(name: string, shape: MeshData, color: Color): SceneEntity {
  const material = new LitMaterial();
  material.color = color;

  const renderer = new MeshRendererBehaviour(gl);
  renderer.mesh = new Mesh();
  renderer.mesh.meshData = shape;
  renderer.shader = new LitShader(gl, material);

  const entity = new SceneEntity(name);
  entity.addBehaviour(renderer);
  scene.addEntity(entity);
  return entity;
}

const cube = addMesh('Cube', new CubePrimitive(1), new Color(0.9, 0.35, 0.3));
cube.transform.setLocalPosition(0, 0.5, 0);
const turn = new RotateBehaviour(); // about y, unless you change its rotationAngle
turn.speed = 45; // degrees per second
cube.addBehaviour(turn);

/** Draws as many pixels as the screen has there, with nothing stretched. */
function resize(): void {
  const density = Math.min(window.devicePixelRatio, 2);
  canvas.width = Math.round(canvas.clientWidth * density);
  canvas.height = Math.round(canvas.clientHeight * density);
  CanvasViewport.rendererWidth = canvas.width;
  CanvasViewport.rendererHeight = canvas.height;
  camera.aspectRatio = canvas.width / canvas.height;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);

engine.loadScene(scene);
scene.isRunning = true; // behaviours update only while the scene runs

let last = performance.now();
requestAnimationFrame(function frame(now) {
  const elapsed = Math.min((now - last) / 1000, 0.1); // seconds
  last = now;
  engine.update(elapsed);
  engine.render();
  InputFrame.clear(); // what was pressed in this frame is over
  requestAnimationFrame(frame);
});
```

[Getting started](https://tugapse.github.io/omega-game-engine/guide/getting-started.html) explains it piece by piece.

## Concepts

| Piece | What it is |
| :--- | :--- |
| `Engine` | Owns the loop's two calls, `update(dt)` and `render()`, and the current scene. `loadScene` swaps scenes. |
| `Scene` | The entities, scene-wide behaviours (such as `PhysicsWorld`), the render pipeline and its settings, and the fog. It holds the resources it uses and releases them on `destroy()`. |
| `SceneEntity` | A named object with a `transform`, a `tag`, children and behaviours. Lights and cameras are entities too. |
| `EntityBehaviour` | Logic and rendering attached to an entity: `initialize`, `onStart`, `onReady`, `update(elapsed)`, `onStop`, `draw`, `destroy`. Renderers, rigid bodies, colliders, terrains and animators are all behaviours. |
| `ScriptBehaviour` | The base of a game's scripts: saves its public fields by itself, updates only in the game, and finds the scene's other behaviours (`need`, `find`, `findAll`). |
| `Transform` | Local position, rotation (Euler degrees or quaternion) and scale, a parent, world matrices; `lookAt`, `rotate`, `worldPosition`, `worldRotationQuat`. |
| `Resources.for(gl)` | The `ResourceManager` of a WebGL context: textures, cubemaps, meshes, models and shaders, cached and shared. |
| `DependencyManager` / `ObjectInstanciator` | The registry of classes by name, used to rebuild saved scenes (and by the editor to list behaviours). |

Units: metres, seconds, degrees in the Euler API, and colours in linear 0–1 RGB (the pipeline encodes sRGB at the end, so the background given to `engine.render` and the fog colour are linear too).

## Guide

How to do things with the public API, with examples that compile and run. It has a site of its own, [tugapse.github.io/omega-game-engine/guide](https://tugapse.github.io/omega-game-engine/guide/), beside the reference of every class.

| Page | What is in it |
| :--- | :--- |
| [Getting started](https://tugapse.github.io/omega-game-engine/guide/getting-started.html) | a first program: the canvas, the camera, the light, the loop |
| [Scenes and entities](https://tugapse.github.io/omega-game-engine/guide/scenes-and-entities.html) | places, parents, finding, hiding and removing |
| [Behaviours](https://tugapse.github.io/omega-game-engine/guide/behaviours.html) | writing the game: scripts, their life, talking to each other |
| [Input](https://tugapse.github.io/omega-game-engine/guide/input.html) | named actions, keyboard, mouse, touch and gamepad |
| [Cameras, lights and picture](https://tugapse.github.io/omega-game-engine/guide/cameras-and-light.html) | a camera that follows, lights, shadows, tone and fog |
| [Shapes and materials](https://tugapse.github.io/omega-game-engine/guide/shapes-and-materials.html) | meshes, textures, instances, shader graphs |
| [Models and animation](https://tugapse.github.io/omega-game-engine/guide/models-and-animation.html) | glTF, FBX and COLLADA, clips, controllers, keys |
| [Sky, water and reflections](https://tugapse.github.io/omega-game-engine/guide/sky-water-and-reflections.html) | day and night, clouds, water, probes |
| [Particles](https://tugapse.github.io/omega-game-engine/guide/particles.html) | smoke, fire, sparks and rain, trails, bouncing |
| [Physics](https://tugapse.github.io/omega-game-engine/guide/physics.html) | bodies, colliders, contacts, a character, rays, 2D |
| [Interface](https://tugapse.github.io/omega-game-engine/guide/interface.html) | HUD, menus, tweens, panels in the world |
| [Sound and music](https://tugapse.github.io/omega-game-engine/guide/sound.html) | emitters, buses, filters, synthesis |
| [Sprites and 2D](https://tugapse.github.io/omega-game-engine/guide/sprites-and-2d.html) | sprite sheets, layers, tile maps, shapes, 2D light |
| [Terrain](https://tugapse.github.io/omega-game-engine/guide/terrain.html) | relief, layers, grass and trees, sculpting |
| [Prefabs, files and saving](https://tugapse.github.io/omega-game-engine/guide/prefabs-and-saving.html) | copies, scenes, levels, loaders |
| [Loading screens](https://tugapse.github.io/omega-game-engine/guide/loading-screens.html) | a scene while the next one gets ready, and its progress |
| [Speed and quality](https://tugapse.github.io/omega-game-engine/guide/performance.html) | presets, options menus, what costs |

## Playground

It runs online at [tugapse.github.io/omega-game-engine/playground](https://tugapse.github.io/omega-game-engine/playground/). In a checkout of the repository:

```bash
npm run playground   # http://localhost:8800 (PORT=9000 for another port)
```

Demo scenes that run straight from `src/`, to try a change to the engine without another project. esbuild serves `playground/` and reloads the page on every save, whether in the engine or the playground. After a GLSL change, also run `npm run embed-shaders`.

- **Lights:** a sun, three point lights going round, a sweeping spot light, shadows, and materials from matte to shiny.
- **Physics:** Rapier with a box pyramid, dominoes, a ramp and a kinematic paddle. Click a body to push it, or click elsewhere to throw a ball.
- **Terrain:** the relief generator with trees, grass, water and fog, plus balls rolling on the heightfield colliders. Click the ground to stamp a shape.

Controls:
- **Mouse:** drag to orbit, Shift or right drag to pan, wheel to zoom.
- **Keys:** WASD to move, Q/E to go down/up, F to re-centre, R to reload the scene.
- **URL:** the scene in the hash (`#physics`) is kept on reload.

There are also scenes for particles, post-processing, shader graphs, reflections, water, text and interfaces.

To add a scene, write a `DemoScene` in `playground/src/scenes/` and add it to `SCENES` in `main.ts`. `playground/src/kit.ts` has the controls panel and one-line helpers for meshes and bodies. `npx tsc -p playground` type-checks it. The playground is not part of the npm package.

## Development

```bash
npm install
npm run build        # embeds the GLSL shaders, tsc to dist/, bundles dist/omega-game-engine.d.ts
npm test             # vitest (no GPU needed)
npm run playground   # demo scenes with live reload
npm run build-js     # rollup browser bundles + api-extractor
npm run check-guide  # compiles the guide's examples and looks up every name it writes
npm run run-guide    # runs every page of the guide in Chrome, with a picture of each
npm run build-guide  # the guide's site into docs/guide/; published once it is in master, without a new version
npm run build-docs   # typedoc into docs/, guide included (the Knowledge Viewer stays in docs/knowledge/)
```

What each script does, how to use it and when, the benchmarks included: [`scripts/README.md`](https://github.com/tugapse/omega-game-engine/blob/develop/scripts/README.md).

`npm run build` runs three steps:

1. `embed-shaders` turns `src/shaders/glsl/**` into `src/shaders/embedded-shaders.ts`, so the engine never fetches shaders from the host app.
2. `tsc` writes `dist/` (`index.js` and a `.d.ts` per file).
3. `build:types` writes `dist/omega-game-engine.d.ts`, a single-file typings bundle. Editors (such as `omega-editor`) use it to type-check user scripts in the browser.

To try a local build in the editor, run `npm install --no-save ../omega-engine` there, then restart `ng serve` and clear `.angular/cache`.

### Layout

| Area | Where | What it does |
| :--- | :--- | :--- |
| Engine and scenes | `src/engine.ts`, `src/entities`, `src/managers/scene-manager.ts` | `Engine` runs the loop. A `Scene` holds `SceneEntity` objects with behaviours. `SceneManager.loadScene` restores a scene from JSON, parents included. |
| Behaviours | `src/behaviours` | `EntityBehaviour`, mesh/instanced/skinned/skybox renderers, a fly camera, sun and rotate behaviours. |
| Resources | `src/core/resources` | `Resources.for(gl)` returns the `ResourceManager` of a WebGL context. It caches textures, cubemaps, meshes, models and shader sources, shares in-flight loads and hands out handles (`acquire` / `release`). |
| Render pipeline | `src/core/render` | Forward pipeline, shadow atlas, render targets, post effects, quality presets. |
| Lights | `src/entities/lights` | Ambient, directional, point and spot lights. Point and spot lights also have a `range`, where their light fades to 0. |
| Materials and shaders | `src/materials`, `src/shaders` | `LitMaterial` + `LitShader` (Blinn-Phong, normal/specular/roughness/AO/emissive maps), unlit, colour, skybox. |
| Terrain | `src/terrain` | `TerrainBehaviour` and its grid, material, biomes, brush, generator, vegetation, grass, stones, outcrops, erosion rules, heightmaps and caves. |
| Physics | `src/physics` | `PhysicsWorld`, `RigidBodyBehaviour`, `ColliderBehaviour` over a swappable backend (`RapierBackend`). |
| Models and animation | `src/parsers`, `src/model`, `src/animation` | glTF, FBX, COLLADA and OBJ/MTL parsers, `ModelInstantiator.instantiate`, `AnimationClip`, `Animator`. |
| Prefabs | `src/prefab` | `PrefabData`, `Prefabs.fromEntity`, `Prefabs.instantiate`, `Prefabs.fromModel`, linked instances and override diff/apply. |
| Primitives and textures | `src/primitives`, `src/textures` | Built-in geometry primitives (cube, sphere, plane, quad, lathe, skybox) and 2D, array, cubemap and render textures. |
| Sky and reflections | `src/sky`, `src/reflections` | The sky's settings, air, clouds, panoramas and sun rays; sky light, reflection probes and what mirrors them. |
| Water | `src/water` | `WaterBehaviour`, its waves, and the look of under water. |
| 2D | `src/sprites` | Sprite, tile map and shape renderers, sprite animation, sorting layers, 2D shadows. |
| Interface and text | `src/ui`, `src/text` | `UiCanvas`, its elements, layout, navigation and tweens; fonts drawn from distance fields. |
| Post-processing | `src/post-processing` | `PostProcessVolume` and the passes of its effects. |
| Particles | `src/particles` | `ParticleSystemBehaviour`, its emitters, looks, collisions and trails. |
| Input | `src/input` | `Input`, its action maps, and the Switch controllers. |
| Shader graphs | `src/shader-graph` | `GraphMaterial` and the shaders that take a compiled graph. |
| Audio | `src/audio` | `AudioEngine` (buses, master volume), `AudioCache`, `VoiceFactory`, `SequencerClock`. |
| Guide | `guide/` | The pages of the guide. `guide/pages.txt` has their order. |
| Tests | `tests/` | Vitest, in Node: anything that does not need a GPU. |

## How it works

### Render pipeline

Each frame, `RenderPipeline.draw()`:

1. Builds a `FrameData` once: camera, visible entities by layer (opaque nearest first, skybox, transparent farthest first), lights and shadow casters.
2. Plans the shadows (`ShadowPlanner.plan`) and draws their depth into one 4096² atlas (`ShadowAtlasPass`):
   - 1 directional light: a 2048² tile, orthographic, following the camera up to `shadowDistance` and snapped to texels;
   - up to 10 spot lights (`maxSpotShadows`, 4 unless the scene asks for more): one 1024² tile each for the first 8, half of that resolution for the last 2;
   - up to 2 point lights: six 512² tiles each, one per cube face.
   The nearest shadow-casting lights to the camera get the budget.
3. Uploads three uniform blocks shared by every shader: `CameraBlock` (binding 0), `LightsBlock` (1, `LightsUBO`) and `ShadowsBlock` (2).
4. Draws the scene into an off-screen `RenderTarget` (RGBA16F when `EXT_color_buffer_float` exists, otherwise RGBA8, plus a depth texture), then runs any passes added with `addPass`.
5. Runs the enabled `PostEffect`s, each reading the previous result (ping-pong between two targets). `RetroEffect` is one to look at; the sun's rays and the look of under water are others.
6. Copies the result to the canvas with exposure, tone mapping (None, Reinhard or ACES), saturation, the sRGB gamma and contrast.
   - Scene shaders write linear, unclamped colour, and only this copy encodes it for the screen.
   - The copy also writes the scene depth, so whatever the host draws afterwards (like the editor's grid and gizmos) is still hidden behind the scene's objects.

**Render textures.** Before the main camera, every other active camera with a `targetTexture` runs the same steps into its own texture:
- The texture is named `rendertexture://<name>` and is `targetWidth` × `targetHeight`. The final copy goes into it instead of the canvas.
- Materials use it like any other texture: `Resources.for(gl).getTexture('rendertexture://minimap')`.
- Each render texture keeps two targets and swaps them after each render. So a camera can see an object that shows its own texture; the object shows the previous frame.

**What is saved.** A scene saves only its `RenderPipelineSettings`: shadows on/off and distance, HDR, tone mapping, exposure, saturation, contrast, terrain detail distance and the retro effect. GPU objects are always rebuilt.

`RenderTarget` and `FullscreenProgram` are exported for custom passes and effects.

### Terrain internals

A terrain is an entity with a `TerrainBehaviour`. Its `grid` (`TerrainGrid`) holds square chunks on a sparse grid.
- **Chunks.** Each chunk is (N+1)² heights in metres, with N a power of two: 128 by default, over 128 m.
- **Borders.** Neighbours share their border row, and every write goes to all the copies, so chunks never come apart. `addChunk(cx, cz)` copies the borders that are already there.
- **Drawing.** Each chunk is drawn by a child entity with a `TerrainChunkRenderer`. The child is `transient`: not saved and not listed in the editor. The renderer writes its vertex buffers from the heights and picks one of four levels of detail by the camera's distance. Skirts hide the cracks between levels.

**Material.** `TerrainMaterial` has up to 8 layers (`TerrainLayer`).
- **Each layer** has a ground texture (made in code, such as grass, dirt, rock, snow, sand or gravel, or from images), a tiling, a tint, and rules on height and slope with noisy edges.
- **Order.** Each layer covers the ones before it wherever its rules hold. The painted splat (two RGBA textures per chunk) goes on top; its weights add up to how much it covers.
- **Blending.** Layers blend by the height of their textures, with triplanar mapping on steep slopes (`triplanar`) and a large-scale variation that hides the tiling.
- **Depth.** A layer with a `depth` (m) is drawn with parallax within 18 m of the camera: its stones stand out and hide each other. The depth comes from the height in the colour's alpha. `parallax` turns it off, as Low and Medium quality do.
- **Code.** All of this is in `terrain.frag`; `terrain-rules.ts` does the same sums in TypeScript.

**Editing**, in world space:
- `sculptAt` (raise, lower, smooth, flatten, noise), `terraceAt` (flat steps), `erodeAt` (droplet erosion: gullies and filled hollows), and `paintAt` (a layer, or erasing back to the rules).
- `beginStroke` / `endStroke` group edits, with `undo` / `redo`.
- `rampAt` (a straight slope between two points) and `stampAt` (a hill, crater, plateau or volcano) are one undo step each, or join the stroke that is open.
- `bakeRules` writes the rules into the painting, so it can be touched up by hand.
- The same tools in terrain space are plain functions (`terrain-shapes.ts`, `terrain-erosion.ts`) that can be tested in Node.

**Relief:**
- **Height functions.** `TerrainRelief.heightField` makes one from a grey image, or from the fractal relief (`ReliefFieldOptions`: scale, octaves, roughness, ridges, flat valleys, plus `warp` to twist it and `island` to sink the edges of an area).
- **Writing.** `TerrainRelief.generateFrom` writes any height function into every chunk; `TerrainRelief.generate` writes the plain relief.
- **Preview.** `Heightmaps.sample` samples a height function.
- **Growing.** `growChunk(cx, cz, height)` adds a chunk filled from a height function, bent to meet the ground it touches.
- **Heightmaps.** `Heightmaps.fromTerrain` / `Heightmaps.toTerrain` handle 16-bit .r16 and 8-bit PNG; `Heightmaps.smooth` evens out the steps of 8-bit images.
- **Reading.** `heightAt`, `normalAt`, `raycast`, and `layerWeightsAt` (what the ground is at a point: the painting over the rules).

**Biomes.** `terrain-biomes.ts` adds a low-frequency height noise (`scale`, `height`, `offset`) to the relief and reads it (0 to 1) to pick up to 4 biomes (`MAX_BIOMES`), blended smoothly (`blend`).
- **Effect.** Biomes never alter heights on their own; each `TerrainBiome` restricts which material `layers` its rules may place and scales `trees` and `grass` density (`Biomes.cover`).
- **Overrides.** A chunk can be assigned its own `biome` (`setChunkBiome`), which fills it and fades out `spread` m into neighbours. Each chunk keeps a derived 17×17 RGBA `biomeMap` (`u_biomeMap` in `terrain.frag`).

**Caves.** `terrain-cave.ts` and `terrain-cave-draft.ts` carve underground spaces beneath the heightfield.
- **Shape.** Each cave is a graph of nodes (`x, y, z, r`, kind `entrance | tunnel | chamber | path`) and capsule edges joined with a smooth union (`CAVE_BLEND`). Tunnels have a walkable flat floor (`CAVE_FLOOR`) and an arched cross-section (`CAVE_SQUASH`), with optional wall roughness (`rough`).
- **Meshes and holes.** Cave geometry is built on change via surface nets and clipped by the ground. Ground cells open to air are marked in `CaveMesher.holes` (open cells skipped, rim cells discarded in `terrain.frag`), and `TerrainShader` in cave mode dims sky light by `caveDarkness` while keeping point and spot lights bright.

**Vegetation.** A `TerrainVegetationBehaviour` beside the terrain scatters species (`BuiltinTrees.species()`: pines and broadleaves) on every chunk.
- **Placement.** Plants grow where their layers and biomes cover the ground, in woods and clearings and off the water, or wherever painted on the terrain's 4-channel plant mask (`paintPlantsAt` for `'trees' | 'grass' | 'stones' | 'rocks'`; set `autoFill = false` to grow only where painted). The same seed and numbers always give the same plants.
- **Rebuilds.** A chunk is built again when its heights or painting change (not during a stroke).
- **Drawing.** Each chunk's plants are drawn as instances, one renderer per part and look.
- `pushOut` keeps a walker out of the trunks.

**Grass.** A `TerrainGrassBehaviour` beside the terrain grows tufts of low-poly blades (`GrassTiles.tuft`) around the camera, wherever the grass layers cover the ground.
- **Tiles.** The ground is cut into 16 m tiles. Tiles within `radius` get their tufts (`GrassTiles.create`, in random order) and draw fewer of them further out (`GrassTiles.falloff`), so the grass thins evenly without being made again.
- **Streaming.** Tiles come and go as the camera moves, one per frame, and are made again when their chunk changes.
- **Look.** The blades sway in the `wind` and are darker at the foot (`tipShade`).
- **Kinds.** Set `kinds` to mix several kinds in patches (`GrassTiles.split`, `patches`). A `GrassKind` has a tuft shape from `GrassTuftOptions` (blades, segments, spread, lean, droop, blade width, height variation), a size, a colour, a darker foot, a tip colour and a share. `GRASS_PRESETS` has a few: Meadow, Dry, Moss, Rushes, Autumn.

**Stones.** A `TerrainPebblesBehaviour` beside the terrain lays small stones near the camera, like the grass: 16 m tiles within `radius`, thinning with distance.
- **Where.** On its `layers` (the terrain's dirt, gravel and rock by default, `PebbleTiles.stonyLayers`), on ground gentler than `maxSlope`, in `clusters`, off the water, and where they are painted on the terrain's 'stones' plant channel. With `autoFill` off, only where painted.
- **Look.** A few rock meshes (`RockMesh.create`, `RockMesh.variants`: icospheres pushed out by noise, flat at the bottom) as instances, each turned, sized and shaded. No shadows, no collision.

**Rock outcrops.** A `TerrainOutcropsBehaviour` beside the terrain sets big rocky crags into it: clusters of 3 to 7 faceted rocks, stretched along the hillside and sunk into it.
- **Where.** Near the camera only (128 m tiles within `radius`), where painted on the terrain's 'rocks' plant channel. With `autoFill` on, also by the rules: a slope band, heights, layers and the biomes (`OutcropRocks.place`).
- **Look.** Instances of six long rock meshes (`OutcropRocks.meshes`), drawn by the terrain's own `TerrainShader` in cave mode: its rock layer on the walls and its earth on flat tops. They cast shadows.

**Erosion rules.** A `TerrainErosionBehaviour` beside the terrain keeps erosion settings with the scene and applies them on demand (`apply`), after a Generate (`afterGenerate`) or on grown chunks (`onGrow`).
- **Kinds.** Water drops (`drops`, `strength`, the engine's `HydraulicErosion.erode`) and earth sliding where the ground is steeper than `talus` (`thermal` rounds, `RuledErosion.thermal`).
- **Rules.** A slope band, a height band, layers and biomes, with a soft edge (`RuledErosion.weight`). The result is blended into the old heights by their weight, so no rule leaves a step. On some chunks only, the neighbours stay as they were and the borders still meet (`RuledErosion.erode`).

**Instancing.** An `InstancedMeshRendererBehaviour` draws one mesh many times in a single call.
- **Instances.** Each instance (`Instancing.pack`) has a place, a turn about y, width and height scales, a tint and a phase. `drawCount` draws only the first ones.
- **Shader variants.** A renderer asks its shader for what it needs (`ShaderVariant`), so one shader serves plain, skinned and instanced meshes.
  - `INSTANCED` reads the instances, in lit shaders and shadow casters.
  - `WIND` sways a mesh by its uv's v.
  - `GRASS` darkens it towards the foot and turns its tips to `tipColor`.
- **Shared programs.** `Shader.shareProgram` lets many shaders with the same sources share one compiled program. Grass tiles and plants use it.

**Physics.** With a `PhysicsWorld`, each chunk gets a heightfield collider (or a trimesh collider excluding hole cells when caves cut through it), rebuilt when a stroke ends.

**Saving.** The scene saves the settings, the material, `relief`, `caves`, and each chunk's heights (16-bit, over `settings.heightRange`, which widens when the ground goes out of it), splat painting, painted `plants`, and per-chunk `biome`.

### Shaders

GLSL sources live in `src/shaders/glsl` and are referenced by `ShaderSources` URIs such as `assets/shaders/frag/default-lit.frag`. Fragment shaders can include `@INCLUDE_LIGHT_FUNC`, `@INCLUDE_FOG_FUNC` and `@INCLUDE_UTIL_FUNC`. After editing a `.glsl`, `.vert` or `.frag` file, run `npm run embed-shaders` (it also runs before `build`).

## Changes

See [CHANGELOG.md](https://github.com/tugapse/omega-game-engine/blob/master/CHANGELOG.md).

## License

MIT.
