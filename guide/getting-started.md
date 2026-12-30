---
title: Getting started
---

# Getting started

By the end of this page a lit cube turns on your screen, and you know the pieces every game made with the engine has.

## Install

```bash
npm install omega-game-engine gl-matrix
```

`gl-matrix` is the vector and matrix library the engine uses. Physics is optional, and has [its own install](physics.md).

## The whole program

The page needs a `<canvas>` with a size.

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
  engine.render([0.02, 0.03, 0.05, 1]); // the background
  InputFrame.clear(); // what was pressed in this frame is over
  requestAnimationFrame(frame);
});
```

## What is in it

| Piece | What it does |
| :--- | :--- |
| `Engine` | Has the two calls of the loop, `update` and `render`, and the scene that runs |
| `Scene` | Everything there is: entities, the fog, how it is drawn |
| `SceneEntity` | One thing in the scene, with a name and a place. Lights and cameras are entities too |
| `EntityBehaviour` | What an entity does: draw a mesh, turn, fall, follow the player |
| `Resources` | Reads files once, and shares them |

## Good to know

- Distances are in metres, times in seconds, and angles in degrees. Up is +Y.
- Colours go from 0 to 1, in linear light. `Colors` has named ones, such as `Colors.gold`.
- The other pages take for granted the `gl`, `scene`, `engine`, `camera` and `addMesh` made here.
- The background is the colour given to `engine.render`, until you add [a sky](sky-water-and-reflections.md). Without one it is that of `gl.clearColor`, but asking for it makes every frame wait for the GPU.
- With the Omega Editor you need none of this: it makes the page, the loop and the scene, and you write only [behaviours](behaviours.md).
