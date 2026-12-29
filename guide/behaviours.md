---
title: Behaviours
---

# Behaviours

A behaviour is a piece of game: what makes a door open or a coin spin. You write a class, and add it to the entities that should do it.

## Write one

Extend `ScriptBehaviour`. This is a complete script, as the Omega Editor makes them:

```ts
import { ClassMetadata, ClassType, header, range, ScriptBehaviour, tooltip, unit } from 'omega-game-engine';

export class Hover extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Hover', type: ClassType.EntityBehaviour, path: 'Scripts' };

  @header('Movement')
  @range(0, 5, 0.1) @unit('m') @tooltip('How far it goes up and down')
  height = 0.5;

  @range(0.1, 10, 0.1) @unit('s')
  seconds = 2;

  private _start = 0;
  private _time = 0;

  protected override onStart(): void {
    this._start = this.transform.localPosition[1];
  }

  override update(elapsed: number): void {
    this._time += elapsed;
    const wave = Math.sin((this._time / this.seconds) * Math.PI * 2);
    const [x, , z] = this.transform.localPosition;
    this.transform.setLocalPosition(x, this._start + wave * this.height, z);
  }
}
```

```ts
import { Color, SpherePrimitive } from 'omega-game-engine';

const balloon = addMesh('Balloon', new SpherePrimitive(0.5), new Color(0.9, 0.2, 0.3));
const hover = new Hover();
hover.height = 1.5;
balloon.addBehaviour(hover);
```

- **Public fields** are saved with the scene, and shown in the editor's inspector. Those whose name starts with `_` are not.
- **`@range`, `@tooltip`** and the others say how the inspector shows a field. They change nothing in the game.
- **`this.transform`** is the entity's place, and **`this.parent`** the entity.

## When each part runs

| Method | When |
| :--- | :--- |
| `onStart()` | Once, before the first `update` |
| `onReady()` | Right after, when everything that started in the same frame has run its `onStart`: the others can be used |
| `update(elapsed)` | Every frame. `elapsed` is in seconds, and 0.1 at most |
| `onStop()` | Once, when the entity leaves the scene or the scene ends |

Multiply speeds by `elapsed`, and the game goes as fast on every computer. Pausing calls nothing: the updates stop, and later go on.

## Use other behaviours

```ts
import { Signal } from 'omega-game-engine';

export class Score extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Score', type: ClassType.EntityBehaviour, path: 'Scripts' };

  private _points = 0;
  /** Tells whoever listens how many there are. */
  readonly changed = new Signal<number>();

  add(points: number): void {
    this._points += points;
    this.changed.emit(this._points);
  }
}

export class Trophy extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Trophy', type: ClassType.EntityBehaviour, path: 'Scripts' };

  pointsNeeded = 3;

  protected override onReady(): void {
    this.parent.setShown(false);
    const stop = this.need(Score).changed.on((points) => this.parent.setShown(points >= this.pointsNeeded));
    this.own(stop); // the listener goes away with the trophy
  }
}

const rules = new SceneEntity('Rules');
rules.addBehaviour(new Score());
scene.addEntity(rules);
balloon.addBehaviour(new Trophy());
```

| Call | Gives |
| :--- | :--- |
| `this.need(Score)` | The scene's `Score`, or a clear error when there is none. It is remembered, so ask as often as you like |
| `this.find(Score)` | The same, or `undefined` |
| `this.findAll(Score)` | All of them |
| `this.parent.getBehaviour(Score)` | The one on this same entity |

Give `this.own` whatever has to be undone at the end: listeners, timers, sounds.

## Draw gizmos in the editor

A gizmo is a drawing that helps whoever edits the scene, such as the range of a turret or the path of a patrol. It shows in the Scene view of the Omega Editor, never in the game.

```ts
import { ClassMetadata, ClassType, Color, GizmoHelper, ScriptBehaviour } from 'omega-game-engine';

export class Turret extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Turret', type: ClassType.EntityBehaviour, path: 'Scripts' };

  range = 8;

  override onDrawGizmos(gizmos: GizmoHelper): void {
    gizmos.color = new Color(1, 0.8, 0.2);
    gizmos.drawArrow(this.transform.worldPosition, [0, 0, 0]);
  }

  override onDrawGizmosSelected(gizmos: GizmoHelper): void {
    gizmos.drawWireSphere(this.transform.worldPosition, this.range);
  }
}
```

`onDrawGizmos` draws all the time, and `onDrawGizmosSelected` only while the entity, or one it is inside of, is selected.

| To draw | Call |
| :--- | :--- |
| Lines | `drawLine`, `drawRay`, `drawArrow`, `drawLineList`, `drawLineStrip` |
| Outlines | `drawWireCircle`, `drawWireSphere`, `drawWireCube`, `drawWireCapsule`, `drawWireMesh`, `drawFrustum` |
| Solids | `drawSphere`, `drawCube`, `drawMesh` |
| A text | `drawLabel` |

Places are in the world. To give them in the entity's own space, turned and scaled with it, set `gizmos.matrix = this.transform.modelMatrix` first.

The game may not be running, so `onStart` may not have run: use the fields and the transform. A game built by the Omega Editor does not have the code of these two methods. What only they call is left out too when it is a function outside the class, but not when it is another method.

## Scenes that contain it

A saved scene has only the names of its behaviours. Say once how each is made, before loading one:

```ts
import { ObjectInstanciator, SceneEntity } from 'omega-game-engine';

for (const type of [Hover, Score, Trophy]) {
  ObjectInstanciator.addDependency(type.metadata.name, () => new type(), type.metadata);
}
```

The Omega Editor does it for you, with every script of a project.

## Good to know

- `ScriptBehaviour` updates only while the game runs. For a behaviour that also works while a scene is edited, extend `EntityBehaviour`.
- A decorator such as `@range` needs TypeScript 5 or a bundler that knows standard decorators, without `experimentalDecorators`.
- A field that holds another entity uses `@entity`, and one that holds a prefab uses `@prefab`: the editor shows a slot to choose it.
