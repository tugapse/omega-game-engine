---
title: Sprites and 2D
---

# Sprites and 2D

A 2D game is a scene seen by a camera without perspective, made of sprites and tile maps in the XY plane. Everything else in this guide works in it too.

## The camera

```ts
import { CameraType } from 'omega-game-engine';

camera.cameraType = CameraType.ORTHOGRAPHIC;
camera.orthoSize = 5; // sees 10 metres from top to bottom
camera.transform.setLocalPosition(0, 0, 10);
camera.transform.setLocalRotation(0, 0, 0);
camera.updateProjectionMatrix();
```

## A sprite that moves

```ts
import { ClassMetadata, ClassType, Keybord, SceneEntity, ScriptBehaviour, SpriteAnimatorBehaviour, SpriteRendererBehaviour } from 'omega-game-engine';

const hero = new SceneEntity('Player');
const sprite = new SpriteRendererBehaviour(gl);
sprite.textureUri = 'sprites/hero.png';
sprite.columns = 8; // the image has 8 × 4 frames
sprite.rows = 4;
sprite.pixelsPerUnit = 16; // 16 pixels are a metre
sprite.pixelArt = true; // sharp pixels
hero.addBehaviour(sprite);

const frames = new SpriteAnimatorBehaviour();
frames.clips = [
  { name: 'idle', frames: [0, 1], fps: 2, loop: true },
  { name: 'run', frames: [8, 9, 10, 11, 12, 13], fps: 12, loop: true },
];
hero.addBehaviour(frames);
scene.addEntity(hero);

export class Hero extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Hero', type: ClassType.EntityBehaviour, path: 'Scripts' };

  speed = 4;

  override update(elapsed: number): void {
    const way = (Keybord.isKeyDown('d') ? 1 : 0) - (Keybord.isKeyDown('a') ? 1 : 0);
    this.transform.translate(way * this.speed * elapsed, 0, 0);
    if (way) this.parent.getBehaviour(SpriteRendererBehaviour)!.flipX = way < 0;
    this.parent.getBehaviour(SpriteAnimatorBehaviour)!.play(way ? 'run' : 'idle');
  }
}
hero.addBehaviour(new Hero());
```

Frames are numbered from 0, left to right and top to bottom. Calling `play` with the clip that already plays lets it go on.

## What is in front

```ts
import { SortingLayers } from 'omega-game-engine';

SortingLayers.set(['Sky', 'Ground', 'Default', 'Effects']); // from the back to the front
sprite.sortingLayer = 'Default';
sprite.orderInLayer = 10; // in front of the others of its layer
```

## A level of tiles

```ts
import { TilemapBehaviour } from 'omega-game-engine';

const level = new SceneEntity('Level');
const map = new TilemapBehaviour(gl);
map.tilesetUri = 'sprites/tiles.png';
map.columns = 10; // the tile set's own grid
map.rows = 6;
map.tileSize = 1;
map.solid = true; // with physics, things stand on it
level.addBehaviour(map);
level.transform.setLocalPosition(-8, -4, 0);
scene.addEntity(level);

const drawing = [
  '......===.......',
  '...==......==...',
  '################',
];
drawing.forEach((row, line) => [...row].forEach((mark, x) => {
  const tile = { '#': 1, '=': 2 }[mark];
  if (tile !== undefined) map.setTile(x, drawing.length - 1 - line, tile);
}));
```

`setTile` with -1 clears a cell. `map.cellAt` says which cell is under a point.

## Hills and platforms

```ts
import { SpriteShapeBehaviour } from 'omega-game-engine';

const hill = new SceneEntity('Hill');
const ground = new SpriteShapeBehaviour(gl);
ground.points = [[-6, 0], [-2, 2], [2, 2.5], [6, 0]];
ground.fillUri = 'sprites/dirt.png';
ground.edgeUri = 'sprites/grass.png';
ground.solid = true;
hill.addBehaviour(ground);
scene.addEntity(hill);
```

After changing a point in place, call `refresh()`.

## Light and shadow

Sprites are drawn as they are until you turn on `lit`. Then `PointLight` and `SpotLight` light them, and with `castShadows` on the light and `castShadows2D` on a sprite, the sprite blocks the light.

```ts
import { Color, PointLight } from 'omega-game-engine';

sprite.lit = true;
map.lit = true;
map.castShadows2D = true;

const lantern = new PointLight('Lantern');
lantern.color = new Color(1, 0.8, 0.5, 2);
lantern.range = 6;
lantern.castShadows = true;
lantern.transform.setParent(hero.transform);
lantern.transform.setLocalPosition(0, 0.5, 1);
scene.addEntity(lantern);
```

## Good to know

- For bodies that stay in the plane, use [the 2D physics](physics.md#in-2d).
- Without a picture yet, a sprite is a white square in the colour of its `material`.
