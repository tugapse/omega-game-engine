---
title: Sky, water and reflections
---

# Sky, water and reflections

The sky is more than a background: it lights the scene, and shiny things and water mirror it.

## A sky

```ts
import { Color, SceneEntity, SkyboxRenderer, SkyboxShader } from 'omega-game-engine';

const sky = new SceneEntity('Sky');
const skybox = new SkyboxRenderer(gl);
skybox.lightsScene = true; // the colour of the sky reaches everything
sky.addBehaviour(skybox);
scene.addEntity(sky);

const look = skybox.shader as SkyboxShader;
look.material.skyColor = new Color(0.2, 0.45, 0.9);
look.material.horizonColor = new Color(0.75, 0.82, 0.9);
look.clouds.useClouds = true;
look.clouds.wheatherCondition = 0.4; // more is more clouds
look.stars.useStars = true;
```

For the colours of real air, at any hour, set `look.material.atmosphere = true`. To use a photograph, put the address of a panorama, `.hdr` or image, in `look.material.panorama`.

## Day and night

`SunBehaviour` moves the sun and changes its light with the hour. Put it on the directional light:

```ts
import { DirectionalLight, SunBehaviour } from 'omega-game-engine';

const sun = new DirectionalLight('Sun');
const day = new SunBehaviour();
day.dayCycleSettings.timeOfDay.value = 9; // the hour, 0 to 24
day.dayCycleSettings.speed.value = 0.1; // how fast time goes; 0 stops it
sun.addBehaviour(day);
scene.addEntity(sun);
```

## Water

```ts
import { WaterBehaviour } from 'omega-game-engine';

const lake = new SceneEntity('Lake');
const water = new WaterBehaviour(gl);
water.waveHeight = 0.2;
water.waveLength = 8;
water.clarity = 6;
water.reflectionSource = 'scene'; // 'sky' is lighter to draw
lake.addBehaviour(water);
lake.transform.setLocalPosition(0, -0.5, 0); // the level
lake.transform.setLocalScale(100, 1, 100); // metres
scene.addEntity(lake);
```

Where the ground is near, the water is clearer and has foam. The camera can go under it.

To make things float, ask where the surface is:

```ts
import { ClassMetadata, ClassType, ScriptBehaviour } from 'omega-game-engine';

export class Float extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Float', type: ClassType.EntityBehaviour, path: 'Scripts' };

  override update(): void {
    const [x, , z] = this.transform.worldPosition;
    const level = this.need(WaterBehaviour).heightAt(x, z); // undefined away from the water
    if (level !== undefined) this.transform.setWorldPosition(x, level, z);
  }
}
```

## Things that mirror

```ts
import { LitMaterial, LitShader, MeshRendererBehaviour, SpherePrimitive } from 'omega-game-engine';

const chrome = new LitMaterial();
chrome.reflection = 1;
chrome.metallic = 1;
chrome.roughness = 0.05;
const orb = addMesh('Orb', new SpherePrimitive(1), new Color(1, 1, 1));
orb.getBehaviour(MeshRendererBehaviour)!.shader = new LitShader(gl, chrome);
```

It mirrors the sky. Indoors that looks wrong: put a `ReflectionProbe` in the room, as big as the room, and what is inside it mirrors the room.

```ts
import { ProbeUpdate, ReflectionProbe } from 'omega-game-engine';

const room = new SceneEntity('Room reflections');
const probe = new ReflectionProbe();
probe.updateMode = ProbeUpdate.Script; // only when told; Load is once, Frames goes on
room.addBehaviour(probe);
room.transform.setLocalPosition(0, 3, 0);
room.transform.setLocalScale(10, 6, 10); // the room
scene.addEntity(room);
probe.capture(); // after moving the furniture
```

## Good to know

- Reflections cost: `ReflectionQuality`, in the settings of [the picture](cameras-and-light.md#exposure-tone-and-fog), says how far they go.
- Fog can take its colour from the sky: `scene.sceneFog.colorFromSky`.
- When something else draws the water, as a shader graph, a `WaterVolumeBehaviour` gives you the same `heightAt` and the look of under water.
