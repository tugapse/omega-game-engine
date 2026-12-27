---
title: Cameras, lights and picture
---

# Cameras, lights and picture

A camera decides what is seen, lights decide how, and the settings of the scene give the picture its last touch.

## A camera that follows

```ts
import { Camera, ClassMetadata, ClassType, ScriptBehaviour } from 'omega-game-engine';
import { vec3 } from 'gl-matrix';

export class Follow extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Follow', type: ClassType.EntityBehaviour, path: 'Scripts' };

  target = 'Player';
  back = 6;
  up = 3;
  /** How fast it catches up: higher is stiffer. */
  stiffness = 5;

  override update(elapsed: number): void {
    const target = this.scene.getEntitieByName(this.target);
    if (!target) return;
    const [x, y, z] = target.transform.worldPosition;
    const here = this.transform.worldPosition;
    const part = 1 - Math.exp(-this.stiffness * elapsed); // the same at any frame rate
    this.transform.worldPosition = vec3.lerp(vec3.create(), here, [x, y + this.up, z + this.back], part);
    this.transform.lookAt([x, y + 1, z]);
  }
}

camera.addBehaviour(new Follow());
```

| Field of `Camera` | What it is |
| :--- | :--- |
| `fieldOfView` | How wide it sees, in degrees |
| `nearPlane` and `farPlane` | Nothing closer or further than these is drawn |
| `cameraType` | `CameraType.ORTHOGRAPHIC` for no perspective, as in 2D games; `orthoSize` is half the height it sees |
| `isMain` | The camera the game is seen through |

```ts
camera.fieldOfView = 60;
camera.farPlane = 500;
camera.updateProjectionMatrix(); // after changing any of them
```

## Lights

```ts
import { Color, DirectionalLight, PointLight, SpotLight } from 'omega-game-engine';

const lamp = new PointLight('Lamp'); // a bulb: every way, up to its range
lamp.color = new Color(1, 0.6, 0.3, 2); // red, green, blue, strength
lamp.range = 12;
lamp.transform.setLocalPosition(2, 3, 1);
scene.addEntity(lamp);

const torch = new SpotLight('Torch'); // a cone, from inner (full) to outer (none)
torch.range = 30;
torch.coneAngles.inner = 15;
torch.coneAngles.outer = 25;
torch.castShadows = true;
torch.transform.setLocalPosition(0, 8, 6);
torch.transform.lookAt([0, 0, 0]);
scene.addEntity(torch);
```

`DirectionalLight` is the sun: only its turn matters. A plain `Light` lights everything the same.

## Shadows

Set `castShadows` on the light. One directional, up to ten spot and two point lights cast them, those nearest the camera first. A scene starts with four of the spot lights: raise `maxSpotShadows` in the settings below for more. If lit surfaces show stripes, raise `shadowDepthBias` a little; if shadows come away from things, lower it.

## Exposure, tone and fog

```ts
import { FogType, RenderQuality, ToneMapping } from 'omega-game-engine';

const settings = scene.renderPipeline.settings;
settings.toneMapping = ToneMapping.ACES; // very bright colours fade out as on film
settings.exposure.value = 1.1;
settings.saturation.value = 1.05;
settings.shadowDistance.value = 80; // less is sharper
settings.maxSpotShadows.value = 10;

scene.sceneFog.enabled = true;
scene.sceneFog.fogType = FogType.EXPONENTIAL;
scene.sceneFog.density = 0.02;
scene.sceneFog.color = new Color(0.6, 0.7, 0.8);

scene.applyQuality(RenderQuality.High);
```

These settings are saved with the scene. For what the player chooses in a menu, see [Speed and quality](performance.md).

## Effects over the picture

A `PostProcessVolume` gives the whole scene glow, colours of its own or a darker border. Only the effects you set are on.

```ts
import { AntiAliasing, PostProcessVolume, SceneEntity } from 'omega-game-engine';

const mood = new SceneEntity('Mood'), look = new PostProcessVolume();
mood.addBehaviour(look);
scene.addEntity(mood);
look.setEffect('bloom', { intensity: 0.8, threshold: 1 }); // what is brighter than white glows
look.setEffect('grading', { temperature: 0.2, saturation: 1.1 }); // a little warmer and more vivid
look.setEffect('vignette', { intensity: 0.3 });

scene.renderPipeline.settings.antiAliasing = AntiAliasing.Fxaa; // smooth edges
```

| Effect | What it does |
| --- | --- |
| `bloom` | Bright things glow |
| `grading` | Exposure, temperature, contrast, saturation, and the shadows, midtones and highlights apart |
| `colorTable` | Colours from an image made in a photo editor |
| `autoExposure` | The picture gets used to the light: dark places brighten little by little |
| `occlusion` | Contact shadows: shade in corners and where things touch |
| `depthOfField` | Sharp at one distance, blurred before and beyond it |
| `vignette`, `aberration`, `grain` | A darker border, colours that come apart at the edges, the noise of a film |

Edges have two ways to be smooth: `AntiAliasing.Fxaa` is cheap and a little soft; `AntiAliasing.Msaa` is sharper and steadier as the camera moves, for more work.

### Out of focus

`depthOfField` measures from the camera, in metres. To keep something sharp as it moves, set the distance from a script:

```ts
import { vec3 } from 'gl-matrix';
import { Camera } from 'omega-game-engine';

look.setEffect('depthOfField', { intensity: 0.6, range: 3 });
const hero = scene.getEntitieByName('Hero')!;
// every frame, in a script's update:
look.depthOfField.distance = vec3.distance(Camera.mainCamera.transform.worldPosition, hero.transform.worldPosition);
```

Glass and particles are blurred as what is behind them.

### Colours from an image

A colour table is a strip of squares (1024 x 32 or 256 x 16, as Unity and Unreal use). Take a neutral one, change its colours together with a screenshot of your game in any photo editor, and save it as PNG, never as JPEG:

```ts
look.setEffect('colorTable', { texture: 'textures/evening.png', intensity: 1 });
```

### In one place

For one place only, turn `isGlobal` off: it counts inside the box of its entity, and fades over `blend` metres around it.

```ts
const cave = new SceneEntity('Cave mood'), dark = new PostProcessVolume();
dark.isGlobal = false;
dark.priority = 1; // over the one for the whole scene
dark.blend = 3;
dark.setEffect('grading', { exposure: -1, saturation: 0.6 });
cave.addBehaviour(dark);
cave.transform.setLocalPosition(20, 2, 0);
cave.transform.setLocalScale(12, 6, 12);
scene.addEntity(cave);
```

A script can change any value as the game runs, or fade a whole volume with `weight`: a flash when the player is hit is a volume whose weight goes from 1 to 0. A camera that draws a map to a texture is better without effects: `camera.postProcessing = false`. The interface is drawn over them and does not change.

## A screen inside the game

A camera with a `targetTexture` draws there, and any material can show it: a mirror, a map, a security screen.

```ts
import { Resources, QuadPrimitive, MeshRendererBehaviour, UnlitMaterial, UnlitShader } from 'omega-game-engine';

const watcher = new Camera();
watcher.name = 'Security camera';
watcher.targetTexture = 'security';
watcher.targetWidth = 512;
watcher.targetHeight = 512;
watcher.transform.setLocalPosition(0, 10, 0);
watcher.transform.lookAt([0, 0, 0.1]);
scene.addEntity(watcher);

const material = new UnlitMaterial();
material.mainTex = await Resources.for(gl).getTexture('rendertexture://security');
const screen = addMesh('Screen', new QuadPrimitive(2), new Color(1, 1, 1));
screen.getBehaviour(MeshRendererBehaviour)!.shader = new UnlitShader(gl, material);
```

## Good to know

- `Camera.mainCamera` is the one in use; `Camera.setMainCamera` changes it.
- Every light with shadows draws the scene again from where it is. Keep them for those that matter.
