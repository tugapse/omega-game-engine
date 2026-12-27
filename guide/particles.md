---
title: Particles
---

# Particles

Smoke, fire, sparks, rain, falling leaves, coins that jump out of a chest: many small things that are born, move and die. A `ParticleSystemBehaviour` on an entity makes them, and they come out of where the entity is, turned as it is turned.

## Smoke

```ts
import { Color, ParticleSystemBehaviour, ParticleValues, SceneEntity } from 'omega-game-engine';

const chimney = new SceneEntity('Smoke');
const smoke = new ParticleSystemBehaviour(gl);
smoke.emission.rate = ParticleValues.constant(20);   // particles a second
smoke.start.life = ParticleValues.range(3, 5);       // seconds, by chance between the two
smoke.start.speed = ParticleValues.range(0.6, 1);
smoke.start.size = ParticleValues.range(0.8, 1.4);
smoke.start.color = new Color(0.55, 0.55, 0.58, 0.45);
smoke.sizeOverLife = { enabled: true, size: ParticleValues.curve([[0, 0.4], [1, 2]]) };
smoke.prewarm = true; // there is smoke already in the first frame
chimney.addBehaviour(smoke);
chimney.transform.setLocalPosition(0, 4, 0);
scene.addEntity(chimney);
```

Without an image each particle is a soft round dot; `smoke.textureUri` gives them one.

## Values

Every value is made with `ParticleValues`: `constant(3)`, `range(2, 4)` for a number by chance, or `curve([[0, 0], [1, 1]], 5)` for one that changes with time (here from 0 to 5). In `start` and `emission` the time is that of the system, over its `duration`; in `sizeOverLife` it is that of each particle.

`colorOverLife.gradient` has five numbers for each colour: where it is (0 to 1), then red, green, blue and alpha.

## Fire and sparks

Images that add light look like fire. With `brightness` above 1 they glow, if the scene has [bloom](./cameras-and-light.md).

```ts
import { ParticleBlending } from 'omega-game-engine';

const sparks = new ParticleSystemBehaviour(gl);
sparks.blending = ParticleBlending.Additive;
sparks.brightness = 4;
sparks.emission.rate = ParticleValues.constant(300);
sparks.start.speed = ParticleValues.range(5, 8);
sparks.start.size = ParticleValues.range(0.05, 0.12);
sparks.start.color = new Color(1, 0.6, 0.2);
sparks.forces.gravity = 1; // falls as things do; below 0 it rises
```

## 3D models

With `ParticleKind.Model` each particle is a mesh with a material, like any other object: it takes the light and has a shadow.

```ts
import { CubePrimitive, LitMaterial, ParticleKind } from 'omega-game-engine';

const stones = new ParticleSystemBehaviour(gl);
stones.kind = ParticleKind.Model; // first: it brings a plain mesh and material
stones.mesh.meshData = new CubePrimitive();
(stones.shader!.material as LitMaterial).roughness = 1;
stones.start.spinX = ParticleValues.range(-400, 400); // degrees a second
stones.start.spinY = ParticleValues.range(-400, 400);
stones.forces.gravity = 1;
```

`stones.scale` stretches every particle along each axis.

## Once, and gone

An explosion is a burst that does not repeat. With `destroyWhenFinished` its entity leaves the scene after the last particle.

```ts
stones.loop = false;
stones.duration = 0.5;
stones.emission.rate = ParticleValues.constant(0);
stones.emission.bursts = [{ time: 0, count: ParticleValues.constant(60), cycles: 1, interval: 0 }];
stones.destroyWhenFinished = true;
stones.onFinished.on(() => console.log('Quiet again'));
```

## From a script

```ts
sparks.playOnStart = false;
sparks.play();
sparks.stop();                 // no more are born; those alive live on
sparks.stop({ clear: true });  // all gone
sparks.emit(20, { position: [0, 1, 0], color: new Color(1, 0, 0) }); // now, where it was hit
```

`position` and `velocity` are in the world.

## Good to know

- `space`: with `ParticleSpace.Local` the particles go along with the entity; with `ParticleSpace.World` they stay behind, as the smoke of a moving train does. For those, `emission.perMetre` makes them by distance.
- `shape` says where they are born: a point, a ball, half a ball, a cone, a box, a circle or a line. `shape.flat` keeps them in the XY plane, for 2D.
- `maxParticles` is how many there can be. When they are all in use, no more are born until some die.
- With a `seed` other than 0 the particles are the same every time.
- Models cost as much as their triangles: 2 000 cubes are cheap, 2 000 detailed trees are not. Large images that cover one another cost more than many small ones.
