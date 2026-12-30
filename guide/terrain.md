---
title: Terrain
---

# Terrain

Large ground with hills, painted by rules and by hand, with grass and trees that grow by themselves. It is made of square chunks, and draws far ones with less detail.

## Make one

```ts
import { Heightmaps, SceneEntity, TerrainBehaviour, TerrainRelief } from 'omega-game-engine';

const land = new SceneEntity('Terrain');
const terrain = new TerrainBehaviour(gl);
for (let z = 0; z < 2; z++) {
  for (let x = 0; x < 2; x++) terrain.grid.add(x, z); // each chunk is 128 m wide
}

const relief = TerrainRelief.heightField(
  { seed: 7, scale: 160, amplitude: 40, ridges: 0.35, island: 0.5 },
  Heightmaps.areaOf(terrain.grid),
);
TerrainRelief.generateFrom(terrain.grid, relief);

land.addBehaviour(terrain);
land.transform.setLocalPosition(-128, 0, -128); // its corner: this centres it
scene.addEntity(land);
```

The same `seed` always gives the same hills. `heightField` gives an ordinary function of x and z, so you can write your own instead: `(x, z) => Math.sin(x / 20) * 5`.

## Stand on it

```ts
const height = terrain.heightAt(10, 20); // in the world; undefined outside
const slope = terrain.normalAt(10, 20); // which way the ground faces
const aim = terrain.raycast([0, 100, 0], [0, -1, 0], 500); // where a line meets it
```

In a scene with [physics](physics.md) the ground is solid, without asking.

## Colour

Layers have a texture and rules about height and slope. Each covers those before it.

```ts
import { TerrainLayers } from 'omega-game-engine';

terrain.material.layers = [
  TerrainLayers.make('Grass', 'grass'),
  TerrainLayers.make('Rock', 'rock', { slope: [35, 90] }), // degrees: only where it is steep
  TerrainLayers.make('Snow', 'snow', { height: [30, 200], slope: [0, 40] }), // only high up
];
terrain.material.changed(true); // the textures changed too
```

Near the camera the ground has depth: cobbles and stones stand out and hide each other. `depth` is how deep, in metres, for each layer; 0 is flat. `terrain.material.parallax = false` turns it off for them all.

## Grass and trees

```ts
import { TerrainGrassBehaviour, TerrainVegetationBehaviour } from 'omega-game-engine';

const grass = new TerrainGrassBehaviour(gl);
grass.height = 0.5;
grass.radius = 60; // drawn up to here
grass.layers = [0]; // where the first layer shows
land.addBehaviour(grass);

land.addBehaviour(new TerrainVegetationBehaviour(gl)); // pines and broadleaves
```

`TerrainPebblesBehaviour` adds small stones, and `TerrainOutcropsBehaviour` rocky crags.

## Change it in the game

```ts
const brush = { radius: 8, strength: 5, hardness: 0.5 };

terrain.beginStroke('heights'); // one step for undo
terrain.sculptAt('raise', [0, 0, 0], brush, 1 / 60); // or lower, smooth, flatten, noise
terrain.endStroke();

terrain.stampAt('crater', [40, 0, 20], 15, 6); // or hill, plateau, volcano
terrain.rampAt([0, 0, 0], [30, 10, 0], 6, 0.5);
terrain.addTunnel([10, 5, 10], [40, 2, 10], 3);
terrain.undo();
```

What is solid follows when the stroke ends.

## From a picture

White is high and black is low:

```ts no-run
const image = await createImageBitmap(await (await fetch('maps/island.png')).blob());
const drawing = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
drawing.drawImage(image, 0, 0);
const pixels = drawing.getImageData(0, 0, image.width, image.height);

const heights = Heightmaps.fromRgba(pixels.data, image.width, image.height);
Heightmaps.toTerrain(terrain.grid, Heightmaps.smooth(heights));
terrain.refreshAll();
```

## Good to know

- The scene saves the heights, the painting and the caves with it.
- `heightAt` and the tools work in the world; `terrain.grid` in the terrain's own metres, from its corner.
- `Biomes` change the layers and the plants from one region to the next.
