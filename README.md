# Omega Game Engine

A 3D game engine for the browser, written in TypeScript on WebGL2: scenes of entities and behaviours, a forward renderer with HDR, tone mapping and shadow-mapped lights, Rapier physics, large editable terrains with biomes, caves, vegetation and grass, animated FBX/COLLADA models, linked prefabs with overrides, Web Audio synthesis and sequencing, and scenes that save to JSON and load back.

It is the engine behind the Omega editor (`omega-editor`) and the games in `omega-games`, and it is published to npm as [`omega-game-engine`](https://www.npmjs.com/package/omega-game-engine).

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
- [Guides](#guides): [behaviours](#writing-a-behaviour), [input](#input), [lights and rendering](#lights-and-rendering), [physics](#physics), [terrain](#terrain), [models and animation](#models-and-animation), [prefabs](#prefabs), [audio](#audio), [resources](#resources-and-textures), [saving scenes](#saving-and-loading-scenes)
- [Playground](#playground)
- [Development](#development)
- [How it works](#how-it-works): [render pipeline](#render-pipeline), [terrain internals](#terrain-internals), [shaders](#shaders)

## Documentation

| | Link |
| :--- | :--- |
| **Knowledge Viewer** | [tugapse.github.io/omega-game-engine/knowledge](https://tugapse.github.io/omega-game-engine/knowledge/): the engine's code as an explorable 3D graph (folders, files and how they depend on each other) |
| **API reference** | [tugapse.github.io/omega-game-engine](https://tugapse.github.io/omega-game-engine/): TypeDoc pages for the engine's classes, behaviours and functions |
| **Editor docs** | [tugapse.github.io/omega-editor](https://tugapse.github.io/omega-editor/): the Omega editor built on this engine |

[![Knowledge Viewer: the engine's code as a graph](media/knowledge-viewer.jpg)](https://tugapse.github.io/omega-game-engine/knowledge/)

## Features

- **Scenes, entities and behaviours.** A `Scene` holds `SceneEntity` objects with a `Transform` (parents and children) and any number of `EntityBehaviour`s, the unit of game logic. `Camera.isMain` and `Camera.findMain` mark and locate a scene's main camera.
- **Rendering.**
  - A forward pipeline that works in linear light, with HDR targets, exposure, tone mapping (Reinhard, ACES), saturation and contrast, plus post effects.
  - Up to 4 spot lights and 2 point lights with shadows, all in one shadow atlas.
  - Camera render textures, instancing, fog, a skybox, and quality presets from Low to Ultra (`EngineQuality.host` for runtime overrides).
- **Materials.** Blinn-Phong `LitMaterial` with normal, specular, roughness, AO and emissive maps; unlit, colour and skybox materials. Custom shaders plug into the same pipeline.
- **Physics.** `PhysicsWorld` on a swappable backend (`RapierBackend` over `@dimforge/rapier3d-compat`).
  - Dynamic, fixed and kinematic bodies, with sphere, box, capsule, cylinder, convex hull, triangle mesh and heightfield colliders.
  - Raycasts, contact and force events, sensors and CCD.
- **Terrain.**
  - Chunked heightfields with four levels of detail, painted by up to 8 layers placed by height and slope rules or by hand, with up to 4 biomes and per-chunk biome overrides.
  - Sculpting, stamps, ramps, terraces, hydraulic and thermal erosion (manual or rule-based), with undo.
  - A relief generator, heightmap import and export, instanced forests, wind-blown grass, stones, rock outcrops, 4-channel plant painting, graph-based caves (surface nets), and heightfield/trimesh colliders.
- **Models and animation.** FBX 7.x and COLLADA meshes with skins and animation clips. `ModelInstantiator.instantiate` places one as a tree of entities with optional scale and fitted colliders (`box` or `convexHull`), keeping meshes referenced by `meshUri`; `Animator` plays, loops and cross-fades its clips.
- **Prefabs.** Standalone entity trees (`Prefabs.fromEntity`, `Prefabs.fromModel`) instantiated with remapped UUIDs (`Prefabs.instantiate`). Linked instances track property and hierarchy overrides, refresh cleanly when the source prefab changes, and can apply changes back (`Prefabs.fromInstance`).
- **Resources.** Per-context caches with shared loads and reference counting, a pluggable loader (for example `asset://` URIs in an editor), and built-in textures.
- **3D sound.** Emitters and a listener as behaviours, with distance, direction, cones, categories and filters (yours too); sounds out of reach or over the limit go on silently.
- **Audio.** Web Audio engine (`AudioEngine`) with master compression, sub-mix buses (`synth`, `sfx`, `music`), shared reverb and delay returns, click-free synthesized voices (`VoiceFactory`), and a Worker-backed `SequencerClock`.
- **Serialization.** Every entity, behaviour, material and render setting saves to JSON, and `SceneManager.loadScene` rebuilds the scene, parents included.
- **Also included:** input (mouse, keyboard, gamepads), primitives (cube, sphere, plane, quad, lathe) and OBJ/MTL parsing.

## Install

```bash
npm install omega-game-engine
# only if you use physics:
npm install @dimforge/rapier3d-compat
```

Rapier is an optional peer dependency: the engine runs without it, and `RapierBackend.load(RAPIER)` takes the module you import, so it is never bundled unless you use it. The engine depends on `gl-matrix` (vectors and matrices); install it too if you build vectors yourself.

## Quick start

A canvas, a camera, a light and a lit cube:

```ts
import {
  Camera, Color, CubePrimitive, DefaultResourceLoader, DependencyManager, DirectionalLight, Engine,
  Light, LitMaterial, LitShader, Mesh, MeshRendererBehaviour, Resources, Scene, SceneEntity,
} from 'omega-game-engine';

const canvas = document.querySelector('canvas')!;
const gl = canvas.getContext('webgl2')!;

// Once per page: register the classes scenes are loaded with, and say how files are fetched.
new DependencyManager().registerDependencies();
Resources.setLoader(new DefaultResourceLoader(async (uri) => uri));

const camera = new Camera();
camera.initialize();
camera.transform.setLocalPosition(0, 2, 6);
camera.transform.lookAt([0, 0.5, 0]);
Camera.setMainCamera(camera);

const engine = new Engine();
engine.initialize(canvas); // input and focus events

const scene = new Scene();
scene.setGlRenderingContext(gl);

const sun = new DirectionalLight('Sun');
sun.color = new Color(1, 0.95, 0.85, 1.2); // a light's alpha is its intensity
sun.transform.setLocalRotation(50, -30, 0); // pitch, yaw, roll in degrees
sun.castShadows = true;
scene.addEntity(sun);

const ambient = new Light('Ambient'); // a plain Light is the ambient light
ambient.color = new Color(0.4, 0.45, 0.55, 1);
scene.addEntity(ambient);

const material = new LitMaterial();
material.color = new Color(0.9, 0.35, 0.3, 1);
material.roughness = 0.4;

const cube = new SceneEntity('Cube');
cube.transform.setLocalPosition(0, 0.5, 0);
cube.transform.setLocalScale(0.5, 0.5, 0.5); // the cube primitive is 2 across
const renderer = new MeshRendererBehaviour(gl);
renderer.mesh = new Mesh();
renderer.mesh.meshData = new CubePrimitive();
renderer.shader = new LitShader(gl, material);
cube.addBehaviour(renderer);
scene.addEntity(cube);

engine.loadScene(scene);
scene.isRunning = true; // behaviours update only while the scene runs

let last = performance.now();
requestAnimationFrame(function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1); // seconds
  last = now;
  engine.update(dt);
  engine.render();
  requestAnimationFrame(frame);
});
```

Size the canvas yourself (`canvas.width`/`height` from its client size × `devicePixelRatio`); the camera follows the canvas aspect.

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

Units: metres, seconds, degrees in the Euler API, and colours in linear 0–1 RGB (the pipeline encodes sRGB at the end, so `gl.clearColor` and the fog colour are linear too).

## Guides

### Writing a behaviour

A game's scripts extend `ScriptBehaviour`. Its public fields are saved with the scene (fields starting with `_` are not), and the class name comes from `metadata`:

```ts
import { ClassMetadata, ClassType, Keybord, ScriptBehaviour, Signal, range } from 'omega-game-engine';

export class Spin extends ScriptBehaviour {
  static metadata: ClassMetadata = {
    name: 'Spin',
    type: ClassType.EntityBehaviour,
    path: 'Behaviours/Spin',
    description: 'Turns the entity about its y axis.',
  };

  /** Degrees per second. */
  @range(0, 720) speed = 90;

  /** Others can listen: `spin.onFast.on((speed) => ...)`. */
  readonly onFast = new Signal<number>();

  protected override onStart(): void {
    // Rules: another of the game's scripts. The listener goes away by itself when the game stops.
    this.own(this.need(Rules).onReset.on(() => (this.speed = 90)));
  }

  public override update(elapsed: number): void {
    const boost = Keybord.isKeyDown('shift') ? 4 : 1;
    this.transform.rotate(0, this.speed * boost * elapsed, 0);
    if (boost > 1) this.onFast.emit(this.speed * boost);
  }
}

cube.addBehaviour(new Spin());
```

A behaviour's run in the game, in a running scene (`scene.isRunning`):

1. `initialize()` when it joins the scene, also while a scene is edited: no game code here.
2. `onStart()` on its first frame active in the running scene, for every new behaviour of that frame first;
3. then `onReady()` for each of them: the others have started, so it is the place to use them;
4. `update(elapsed)` every frame from then on (`elapsed` is at most `Scene.MAX_STEP`, 0.1 s);
5. `onStop()` once when its entity leaves the scene, it is removed, or the scene is destroyed (Stop in the editor); then what `own(cleanup)` was given is undone. Pausing is not a stop.

`Scene.findBehaviour(Type)` and `findBehaviours(Type)` find behaviours by class; `entity.findChild(name)`, `descendants()` and `setShown(visible)` work on what is under an entity; `Prefabs.spawn(scene, 'asset://<id>', { position })` places a copy of a prefab, and `scene.removeTree(entity)` takes one out.

To load scenes that contain it, register it once, next to `registerDependencies()` (the editor does this for a project's scripts):

```ts
import { ObjectInstanciator } from 'omega-game-engine';

ObjectInstanciator.addDependency('Spin', () => new Spin(), Spin.metadata);
```

### Input

`Engine.initialize(canvas)` listens for input; read it anywhere:

- `Keybord.isKeyDown(key)`, `isKeyPressed(key)`, `isKeyReleased(key)`. Keys are `KeyboardEvent.key` in lower case (`'w'`, `'shift'`, `' '`). The class name is spelt `Keybord`.
- `Mouse.isMouseButtonDown(button)`, `Mouse.getMousePosition()`, `Mouse.getMouseMovement()`, `Mouse.getMouseWheelDelta()`.
- `GamepadManager.gamepads` (call `GamepadManager.update()` each frame).

### Lights and rendering

```ts
import { Color, PointLight, RenderQuality, SpotLight, ToneMapping } from 'omega-game-engine';

const lamp = new PointLight('Lamp');
lamp.color = new Color(1, 0.6, 0.3, 2); // alpha = intensity
lamp.range = 12; // fades to 0 at the range
lamp.castShadows = true;
lamp.transform.setLocalPosition(2, 3, 1);
scene.addEntity(lamp);

const spot = new SpotLight('Spot');
spot.color = new Color(1, 1, 1, 4);
spot.range = 30;
spot.coneAngles.inner = 15;
spot.coneAngles.outer = 25;
spot.transform.setLocalPosition(0, 8, 6);
spot.transform.lookAt([0, 0, 0]);
scene.addEntity(spot);

const settings = scene.renderPipeline.settings; // saved with the scene
settings.toneMapping = ToneMapping.ACES;
settings.exposure.value = 1.1;
scene.applyQuality(RenderQuality.High); // pipeline + terrains, grass and trees
```

Every light has `castShadows`, `shadowStrength` (0–1) and `shadowDepthBias` / `shadowNormalBias` (in shadow-map texels). `RenderPipelineSettings.suggestedQuality(gl)` picks a preset for the GPU, and `EngineQuality.host` lets a game's options menu scale the scene's settings without changing what is saved. Fog is `scene.sceneFog` (`enabled`, `fogType`, `density`, `color`).

### Physics

```ts
import RAPIER from '@dimforge/rapier3d-compat';
import { vec3 } from 'gl-matrix';
import { ColliderBehaviour, PhysicsWorld, RapierBackend, RigidBodyBehaviour, RigidBodyType } from 'omega-game-engine';

const world = new PhysicsWorld(await RapierBackend.load(RAPIER), { fixedTimeStep: 1 / 60 });
scene.addBehaviour(world);

const body = new RigidBodyBehaviour();
body.bodyType = RigidBodyType.Dynamic; // or Fixed, Kinematic
ball.addBehaviour(body);

const collider = new ColliderBehaviour({ type: 'sphere', radius: 1 });
collider.restitution = 0.6;
ball.addBehaviour(collider);

body.applyImpulse(vec3.fromValues(0, 5, 0));
const hit = world.raycast(vec3.fromValues(0, 10, 0), vec3.fromValues(0, -1, 0));
world.onContact((e) => { /* contact started or ended */ });
```

- **Shapes and scale.** Colliders scale with their entity: a unit shape on a scaled entity fits the scaled mesh.
- **Static geometry.** A collider with no body is fixed.
- **Kinematic bodies** follow their entity's transform, so move them by moving the entity.
- **Frozen axes.** `body.freezePosition` and `body.freezeRotation` (x, y, z of the world) keep a body from moving along or turning around an axis: `[true, true, true]` in `freezeRotation` keeps a character upright. `body.freeze(position, rotation)` changes them while the game runs.
- **Timing.** The body exists after the world's next step. To set a starting velocity, wait for `body.created` or use `world.onBeforeStep`.
- **Terrain.** A terrain in a scene with a world gets heightfield colliders.

### Terrain

```ts
import {
  SceneEntity, TerrainBehaviour, TerrainGrassBehaviour, TerrainVegetationBehaviour,
  TerrainRelief, Heightmaps,
} from 'omega-game-engine';

const entity = new SceneEntity('Terrain');
entity.transform.setLocalPosition(-128, 0, -128);

const terrain = new TerrainBehaviour(gl);
for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) terrain.grid.add(x, z); // 2 × 2 chunks of 128 m
TerrainRelief.generateFrom(terrain.grid, TerrainRelief.heightField({ seed: 7, scale: 160, amplitude: 55, ridges: 0.35, island: 0.5 }, Heightmaps.areaOf(terrain.grid)));
entity.addBehaviour(terrain);
entity.addBehaviour(new TerrainVegetationBehaviour(gl)); // trees where the layers allow
entity.addBehaviour(new TerrainGrassBehaviour(gl)); // grass around the camera
scene.addEntity(entity);

const p = terrain.raycast(origin, direction, 1000);
if (p) terrain.stampAt('volcano', p, 30, 20); // hill, crater, plateau, volcano
const y = terrain.heightAt(x, z, true);
```

The material's layers (`terrain.material.layers`) have height and slope rules, and `Biomes.defaults()` adds up to 4 biomes (`TerrainRelief.field` / `setChunkBiome`). Tools are `sculptAt`, `paintAt`, `paintPlantsAt` (`'trees' | 'grass' | 'stones' | 'rocks'`), `rampAt`, `terraceAt` and `erodeAt`, with `beginStroke` / `endStroke`, `undo` and `redo`. Companion behaviours add stones (`TerrainPebblesBehaviour`), rock outcrops (`TerrainOutcropsBehaviour`) and rule-based erosion (`TerrainErosionBehaviour`). Caves can be carved with `addCave`, `addTunnel` and `addPit`. Heightmaps come in and go out with `Heightmaps.toTerrain` / `Heightmaps.fromTerrain`. See [terrain internals](#terrain-internals).

### Models and animation

```ts
import { Animator, ModelInstantiator } from 'omega-game-engine';

const { root, missingTextures, clipCount } = await ModelInstantiator.instantiate(gl, 'models/robot.fbx', {
  name: 'Robot',
  scene,
  scale: 1,
  collider: 'box', // 'none' | 'box' | 'convexHull'
});
const animator = root.behaviours.find((b) => b instanceof Animator) as Animator | undefined;
await animator?.whenLoaded();
animator?.crossFade('Run', 0.3);
```

FBX 7.x (binary and ASCII) and COLLADA are read. The root is scaled to metres (multiplied by `scale`); bones are ordinary entities. Both static and skinned meshes save only references to the model file (`meshUri`, `clipUris`), never their vertices. Clips exported on their own (for example Mixamo "Without Skin") play on any model with the same bone names. For COLLADA images in separate files, pass `resolveImage`. To save an imported model as a reusable prefab, use `Prefabs.fromModel`.

### Prefabs

```ts
import { Prefabs, PrefabInstances } from 'omega-game-engine';

// Save an entity tree or import a model directly as prefab data:
const cratePrefab = Prefabs.fromEntity(crateEntity, { name: 'Crate' });
const { prefab: robotPrefab } = await Prefabs.fromModel(gl, 'models/robot.fbx', { collider: 'box' });

// Place a linked instance (fresh UUIDs, tracked back to the source URI):
const { root } = await Prefabs.instantiate(gl, scene, robotPrefab, { prefabUri: 'prefabs/robot.prefab' });
root.transform.setLocalPosition(4, 0, 0);

// Store per-instance edits before saving the scene, then refresh when the prefab updates:
PrefabInstances.updateOverrides(root, robotPrefab);
await PrefabInstances.refreshAll(gl, scene, async (uri) => loadPrefabJson(uri));

// Or push an instance's edits back to the source prefab:
const updatedPrefab = Prefabs.fromInstance(root, robotPrefab);
```

- **UUID remapping.** Every entity, transform and behaviour in an instance gets a fresh UUID, and internal references (parents, `boneIds`) are remapped automatically.
- **Linked overrides.** Overrides record changed properties plus added/removed entities and behaviours, ignoring bones actively posed by an `Animator`. Pass `keep: 'rootTransform'` to `PrefabInstances.refresh` to revert an instance to its prefab.

### Audio

**Sounds in a scene.** An `AudioEmitterBehaviour` plays audio files where its entity is, and the main camera hears them, or an `AudioListenerBehaviour` when the scene has one. Add a `SceneAudio` before the scene starts (the editor's Play and exported games do it):

```ts
import { AudioEmitterBehaviour, LowPassFilter, SceneAudio, Sound } from 'omega-game-engine';

scene.addBehaviour(new SceneAudio());

const emitter = new AudioEmitterBehaviour();
emitter.clips = [{ name: 'engine', uri: 'audio/engine.mp3' }, { name: 'horn', uri: 'audio/horn.wav' }];
emitter.playOnStart = false;
emitter.maxDistance = 80;
car.addBehaviour(emitter);

emitter.play('engine', { loop: true });
emitter.play('horn');                      // over the engine
emitter.filters = [new LowPassFilter()];   // the car went behind a wall
emitter.getFilter(LowPassFilter)!.frequency = 500;
emitter.stop(0.5);                         // everything, fading out

Sound.playAt('audio/explosion.ogg', [0, 0, 10]);
Sound.play('audio/theme.mp3', { bus: 'music', loop: true });
Sound.setVolume('music', 0.4);
```

- **Files.** Whatever the browser decodes: wav, mp3 and m4a are the safest, flac and ogg work in most. They go through the resource loader, once each, and are decoded whole (3 minutes in stereo take about 60 MB). One that cannot be read warns once and the game goes on.
- **The first click.** Browsers allow no sound before it. Until `Sound.unlocked`, sounds that repeat wait and the ones that play once are dropped; `Sound.onUnlocked` says when.
- **How many.** 32 sounds are heard at once (`SceneAudio.maxVoices`). The quietest, and the ones out of reach, go on silently and come back at the right point.
- **Filters** run in order, on an emitter or on the listener (everything): low-pass, high-pass, band-pass, echo, reverb and distortion, or `AudioFilterPresets.create('underwater')`. Fields can change while they play.

Your own filter makes its nodes in `build` and passes its fields on in `apply`:

```ts
import { AudioFilter, AudioFilterNodes, ClassType, ObjectInstanciator } from 'omega-game-engine';

export class TremoloFilter extends AudioFilter {
  protected override _className = 'TremoloFilter';
  speed = 5;

  build(ctx: BaseAudioContext): AudioFilterNodes {
    const volume = ctx.createGain();
    const wave = ctx.createOscillator();
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    wave.connect(depth).connect(volume.gain);
    wave.start();
    return { input: volume, output: volume, wave };
  }

  apply(nodes: AudioFilterNodes): void {
    this.glide(nodes, nodes['wave'].frequency, this.speed); // without clicks
  }
}

// In registerDependencies, so that scenes load it and the editor lists it:
ObjectInstanciator.addDependency('TremoloFilter', () => new TremoloFilter(), {
  name: 'TremoloFilter', type: ClassType.AudioFilter, path: 'Audio', description: 'Shakes the volume.',
});
```

**Synthesized sound** does not need a scene:

```ts
import { AudioCache, AudioEngine, SequencerClock, VoiceFactory } from 'omega-game-engine';

const audio = new AudioEngine();
await audio.initialize(); // call inside a user gesture to resume AudioContext
audio.setMasterVolume(0.8);
audio.setBusVolume('synth', 0.9);

const cache = new AudioCache(audio.getContext());
const voices = new VoiceFactory(
  audio.getContext(),
  cache,
  audio.getSynthBus(),
  audio.getReverbBus(),
  audio.getDelayBus(),
);

const clock = new SequencerClock(audio.getContext(), { bpm: 120, ticksPerBeat: 4, lookaheadMs: 150, overlapMs: 35 });
clock.start((tick, time, stepDuration) => {
  if (tick % 4 === 0) {
    voices.triggerSynthVoice('sawtooth', { frequency: 220, duration: stepDuration * 0.8, volume: 0.4, reverbMix: 0.2 }, time);
  }
});
```

`AudioEngine` builds a master chain (gain → compressor → analyser) with `synth`, `sfx` and `music` sub-mix buses plus shared synthetic reverb and feedback delay returns. `VoiceFactory` disconnects finished nodes automatically and uses click-free envelopes (`VoiceFactory.envelopeTiming`).

### Resources and textures

```ts
const tex = await Resources.for(gl).getTexture('textures/crate.png');
material.mainTex = tex;
```

- **Loading.** `Resources.setLoader(loader)` decides how URIs become files. `DefaultResourceLoader` uses `fetch` and `<img>` behind a URI resolver; an editor can plug in its own loader for `asset://<id>`.
- **Caching.** Loads are cached and shared per context.
- **Missing files.** A texture that fails to load becomes the magenta `builtin://missing` and keeps its URI.
- **Built-in textures:** `builtin://white`, `black`, `normal` and `missing`.

### Saving and loading scenes

```ts
import { SceneManager } from 'omega-game-engine';

const json = scene.toJsonObject();
localStorage.setItem('level', JSON.stringify(json));

const restored = await SceneManager.loadScene(gl, JSON.parse(localStorage.getItem('level')!));
engine.loadScene(restored);
```

- **Classes.** Every class in the file must be registered: the engine's own come from `registerDependencies()`, and yours from `ObjectInstanciator.addDependency`.
- **GPU objects** are always rebuilt from the saved settings.

A script changes the running scene by its name:

```ts
import { Scenes } from 'omega-game-engine';

await Scenes.load('Level 2');   // Scenes.names lists them, Scenes.current is the one running
```

Games exported by the Omega Editor and the editor's Play already know their scenes. In your own page, tell the engine how to load them with `Scenes.setHost(host)` (see `SceneHost`).

## Playground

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

To add a scene, write a `DemoScene` in `playground/src/scenes/` and add it to `SCENES` in `main.ts`. `playground/src/kit.ts` has the controls panel and one-line helpers for meshes and bodies. `npx tsc -p playground` type-checks it. The playground is not part of the npm package.

## Development

```bash
npm install
npm run build        # embeds the GLSL shaders, tsc to dist/, bundles dist/omega-game-engine.d.ts
npm test             # vitest (no GPU needed)
npm run playground   # demo scenes with live reload
npm run build-js     # rollup browser bundles + api-extractor
npm run build-docs   # typedoc into docs/ (the Knowledge Viewer stays in docs/knowledge/)
```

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
| Models and animation | `src/parsers`, `src/model`, `src/animation` | FBX, COLLADA and OBJ/MTL parsers, `ModelInstantiator.instantiate`, `AnimationClip`, `Animator`. |
| Prefabs | `src/prefab` | `PrefabData`, `Prefabs.fromEntity`, `Prefabs.instantiate`, `Prefabs.fromModel`, linked instances and override diff/apply. |
| Primitives and textures | `src/primitives`, `src/textures` | Built-in geometry primitives (cube, sphere, plane, quad, lathe, skybox) and 2D, array, cubemap and render textures. |
| Audio | `src/audio` | `AudioEngine` (buses, master volume), `AudioCache`, `VoiceFactory`, `SequencerClock`. |
| Tests | `tests/` | Vitest, in Node: anything that does not need a GPU. |

## How it works

### Render pipeline

Each frame, `RenderPipeline.draw()`:

1. Builds a `FrameData` once: camera, visible entities by layer (opaque nearest first, skybox, transparent farthest first), lights and shadow casters.
2. Plans the shadows (`ShadowPlanner.plan`) and draws their depth into one 4096² atlas (`ShadowAtlasPass`):
   - 1 directional light: a 2048² tile, orthographic, following the camera up to `shadowDistance` and snapped to texels;
   - up to 4 spot lights: one 1024² tile each;
   - up to 2 point lights: six 512² tiles each, one per cube face.
   The nearest shadow-casting lights to the camera get the budget.
3. Uploads three uniform blocks shared by every shader: `CameraBlock` (binding 0), `LightsBlock` (1, `LightsUBO`) and `ShadowsBlock` (2).
4. Draws the scene into an off-screen `RenderTarget` (RGBA16F when `EXT_color_buffer_float` exists, otherwise RGBA8, plus a depth texture), then runs any passes added with `addPass`.
5. Runs the enabled `PostEffect`s, each reading the previous result (ping-pong between two targets). `RetroEffect` is the built-in one.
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
- **Shader defines.**
  - `INSTANCED` reads the instances, in lit shaders and shadow casters.
  - `WIND` sways a mesh by its uv's v.
  - `GRASS` darkens it towards the foot and turns its tips to `tipColor`.
- **Shared programs.** `Shader.shareProgram` lets many shaders with the same sources share one compiled program. Grass tiles and plants use it.

**Physics.** With a `PhysicsWorld`, each chunk gets a heightfield collider (or a trimesh collider excluding hole cells when caves cut through it), rebuilt when a stroke ends.

**Saving.** The scene saves the settings, the material, `relief`, `caves`, and each chunk's heights (16-bit, over `settings.heightRange`, which widens when the ground goes out of it), splat painting, painted `plants`, and per-chunk `biome`.

### Shaders

GLSL sources live in `src/shaders/glsl` and are referenced by `ShaderSources` URIs such as `assets/shaders/frag/default-lit.frag`. Fragment shaders can include `@INCLUDE_LIGHT_FUNC`, `@INCLUDE_FOG_FUNC` and `@INCLUDE_UTIL_FUNC`. After editing a `.glsl`, `.vert` or `.frag` file, run `npm run embed-shaders` (it also runs before `build`).

## Changes

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT.
