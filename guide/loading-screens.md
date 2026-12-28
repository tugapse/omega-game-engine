---
title: Loading screens
---

# Loading screens

A big scene takes a while to be ready: its images, its shaders, its terrain. A loading screen is a small scene shown meanwhile, so the player never sees a level appear in pieces.

In a game made with the Omega editor, choose the scene in the project settings and there is nothing else to do. With the engine alone, tell `Scenes` where your scenes are, and which one is the loading screen.

## Say where the scenes are

```ts
import { Camera, Color, LoadingProgressBehaviour, Scene, SceneHost, Scenes, UiFactory } from 'omega-game-engine';

function loadingScene(): Scene {
  const made = new Scene();
  made.setGlRenderingContext(gl);
  const eye = new Camera();
  eye.isMain = true;
  made.addEntity(eye);
  const hud = UiFactory.canvas(gl, 'Loading');
  made.addEntity(hud);
  const bar = UiFactory.addTo(made, UiFactory.element('progress', 'Bar'), hud);
  bar.addBehaviour(new LoadingProgressBehaviour()); // fills the bar beside it
  return made;
}

function levelScene(): Scene {
  const made = new Scene();
  made.setGlRenderingContext(gl);
  const eye = new Camera();
  eye.isMain = true;
  eye.background = [0.4, 0.6, 0.9, 1];
  made.addEntity(eye);
  return made;
}

const host: SceneHost = {
  names: ['Loading', 'Level 1'],
  loadingScreen: 'Loading',
  prepare: async (name) => (name === 'Loading' ? loadingScene() : levelScene()),
  activate: (name, next) => {
    const before = engine.currentScene;
    engine.loadScene(next);
    const seen = Camera.findMain(next.objects);
    if (seen) Camera.setMainCamera(seen);
    next.isRunning = true;
    before?.destroy();
  },
};
Scenes.setHost(host);

void Scenes.load('Level 1');
```

`prepare` builds a scene without showing it, and `activate` puts it on the screen. Between the two, `Scenes` waits for the files and the shaders and draws the scene unseen, until nothing is missing.

## What you can ask for

| Write | And |
| :--- | :--- |
| `Scenes.load(name)` | The loading screen is shown while the scene gets ready |
| `Scenes.load(name, { loadingScreen: false })` | It is not |
| `Scenes.load(name, { loadingScreen: 'Boss intro' })` | Another scene takes its place |
| `Scenes.progress` | How much is ready, from 0 to 1. It never goes back |
| `Scenes.loading` | The name of the scene that is getting ready, or null |

A scene that starts again goes without it, as everything is there already. Write `{ loadingScreen: true }` to show it all the same.

## Slow work of your own

A script that makes something big, such as a maze, does it in `prepareToShow`. It is called behind the loading screen until it returns true, so do a part each time.

```ts
import { EntityBehaviour } from 'omega-game-engine';

class Maze extends EntityBehaviour {
  rows = 40;
  private _made = 0;

  override prepareToShow(): boolean {
    if (this._made < this.rows) this.makeRow(this._made++);
    return this._made >= this.rows;
  }

  protected override onStart(): void {
    while (!this.prepareToShow()); // without a loading screen, all at once
  }

  private makeRow(row: number): void {
    console.log(`Row ${row}`);
  }
}
```

## Good to know

- The new scene does not run behind the loading screen: `onStart`, sound and physics begin when it is shown.
- Keep the loading screen light, with a few images. It is loaded too, before it is seen.
- It is up for half a second at least, so that it does not flash. After 30 seconds the scene is shown as it is, with a warning in the console.
- While a level gets ready its physics world is already `PhysicsWorld.main`, so the loading screen should do without physics.
