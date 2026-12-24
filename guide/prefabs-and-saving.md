---
title: Prefabs, files and saving
---

# Prefabs, files and saving

A prefab is a thing with everything it is made of, ready to be put in the scene many times. A scene is saved the same way: as text.

## Make copies

```ts
import { Color, CubePrimitive, Prefabs } from 'omega-game-engine';

const crate = addMesh('Crate', new CubePrimitive(1), new Color(0.7, 0.5, 0.3));
const prefab = Prefabs.fromEntity(crate); // plain data: JSON.stringify works

for (let i = 0; i < 5; i++) {
  const copy = await Prefabs.instantiate(gl, scene, prefab);
  copy.root.transform.setLocalPosition(i * 1.5, 0.5, 0);
}
```

From a file, in the middle of the game:

```ts no-run
await Prefabs.preload(scene, 'prefabs/enemy.prefab'); // while loading, so the first one does not wait
const enemy = await Prefabs.spawn(scene, 'prefabs/enemy.prefab', { position: [0, 0, 5] });
scene.removeTree(enemy);
```

`Prefabs.fromModel` makes one from an FBX or COLLADA file. For copies that follow their prefab when it changes, and keep what was changed in each, see `PrefabInstances`.

## Save and load a scene

```ts
import { Camera, SceneManager } from 'omega-game-engine';

const text = JSON.stringify(scene.toJsonObject());

const restored = await SceneManager.loadScene(gl, JSON.parse(text));
Camera.setMainCamera(Camera.findMain(restored.objects)!); // its own camera, no longer the old one
scene.destroy();
engine.loadScene(restored);
restored.isRunning = true;
```

Every class in the file must be known: the engine's are, after `registerDependencies()`, and yours after [`ObjectInstanciator.addDependency`](behaviours.md#scenes-that-contain-it).

This saves the whole scene, for levels. For the player's progress, keep only what matters:

```ts
interface Progress { level: string; coins: number }

const save = (progress: Progress) => localStorage.setItem('progress', JSON.stringify(progress));
const load = (): Progress => JSON.parse(localStorage.getItem('progress') ?? '{"level":"Level 1","coins":0}');

save({ ...load(), coins: 12 });
```

## Go to another scene

In a game made with the Omega Editor:

```ts no-run
import { Scenes } from 'omega-game-engine';

await Scenes.load('Level 2'); // the old one stays on screen until the new one is ready
```

In a page of your own, say how a scene is found:

```ts
import { Scenes } from 'omega-game-engine';

const levels = ['Menu', 'Level 1', 'Level 2'];
Scenes.setHost({
  names: levels,
  prepare: async (name) => SceneManager.loadScene(gl, await (await fetch(`levels/${name}.scene`)).json()),
  activate: (_name, next) => {
    engine.currentScene?.destroy();
    Camera.setMainCamera(Camera.findMain(next.objects)!);
    engine.loadScene(next);
    next.isRunning = true;
  },
}, 'Menu');
```

## Files

`Resources` reads each file once for everybody who asks:

```ts
import { DefaultResourceLoader, Resources } from 'omega-game-engine';

// Every address goes through here: a folder, another server, a name turned into a file.
Resources.setLoader(new DefaultResourceLoader(async (uri) => `https://cdn.example.com/game/${uri}`));

const files = Resources.for(gl);
const texture = await files.getTexture('textures/crate.png');
```

What a scene uses is let go when it is destroyed. `Resources.trim()` frees what nobody uses any more.

## Good to know

- A file that is missing does not stop the game: a texture turns magenta, and a sound is silent.
- Fields that start with `_` are not saved.
