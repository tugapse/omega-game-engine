---
title: Physics
---

# Physics

Things fall, roll and bump into each other. The engine uses [Rapier](https://rapier.rs), which you install only if you want physics:

```bash
npm install @dimforge/rapier3d-compat   # for 3D
npm install @dimforge/rapier2d-compat   # for 2D: circles and boxes that stay in the plane
```

## The world, a floor and a ball

```ts
import RAPIER from '@dimforge/rapier3d-compat';
import {
  ColliderBehaviour, Color, CubePrimitive, PhysicsWorld, RapierBackend, RigidBodyBehaviour, RigidBodyType, SpherePrimitive,
} from 'omega-game-engine';

const world = new PhysicsWorld(await RapierBackend.load(RAPIER));
scene.addBehaviour(world); // before what falls in it

const floor = addMesh('Floor', new CubePrimitive(1), new Color(0.4, 0.45, 0.4));
floor.transform.setLocalScale(20, 1, 20);
floor.transform.setLocalPosition(0, -0.5, 0);
floor.addBehaviour(new ColliderBehaviour({ type: 'box', halfExtents: [0.5, 0.5, 0.5] }));

const ball = addMesh('Ball', new SpherePrimitive(0.5), new Color(0.9, 0.4, 0.2));
ball.transform.setLocalPosition(0, 5, 0);
const body = new RigidBodyBehaviour();
body.bodyType = RigidBodyType.Dynamic;
ball.addBehaviour(body);
const shape = new ColliderBehaviour({ type: 'sphere', radius: 0.5 });
shape.restitution = 0.6; // how much it bounces
ball.addBehaviour(shape);
```

A **collider** is a shape things bump into. A **rigid body** makes the entity move. A collider without a body never moves: floors and walls.

Colliders are measured before the entity's scale, and grow with it. The floor's box is half a metre each way, as the cube it wraps, and ends up 20 m wide.

| Kind of body | Moves |
| :--- | :--- |
| `RigidBodyType.Dynamic` | by gravity and by what pushes it |
| `RigidBodyType.Kinematic` | as you or an animation move its entity, and pushes the others: lifts, doors |
| `RigidBodyType.Fixed` | never |

Shapes are `sphere`, `box`, `capsule`, `cylinder`, `convexHull`, `trimesh` and `heightfield`: see `ColliderShape`.

## Push things

```ts
import { vec3 } from 'gl-matrix';

world.step(1 / 60); // bodies exist from the next step on

body.applyImpulse(vec3.fromValues(0, 5, 0)); // a kick, once
body.addForce(vec3.fromValues(2, 0, 0)); // the wind: pushes until resetForces()
body.setLinearVelocity(vec3.fromValues(0, 0, -3));
body.teleport(vec3.fromValues(0, 5, 0)); // to move it yourself
```

In a behaviour none of this needs the `world.step`: by its first `update` the bodies are there. Do not move the entity of a dynamic body with its transform.

## Know when things touch

```ts
import { ClassMetadata, ClassType, ScriptBehaviour } from 'omega-game-engine';

export class Coin extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Coin', type: ClassType.EntityBehaviour, path: 'Scripts' };

  protected override onStart(): void {
    const collider = this.parent.getBehaviour(ColliderBehaviour)!;
    collider.sensor = true; // the player goes through it
    collider.contactEvents = true; // and it tells
    collider.onContact = (event, other) => {
      if (event.started && other.parent.name === 'Player') this.scene.removeTree(this.parent);
    };
  }
}
```

`world.onContact` tells about every pair, and `world.onContactForce` how hard they hit, for colliders with a `contactForceThreshold`.

## A character that runs and jumps

Keep it upright, set its speed, and look for the floor under it:

```ts
import { Keybord } from 'omega-game-engine';

export class Runner extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Runner', type: ClassType.EntityBehaviour, path: 'Scripts' };

  speed = 5;
  jump = 6;

  private get _body(): RigidBodyBehaviour {
    return this.parent.getBehaviour(RigidBodyBehaviour)!;
  }

  protected override onReady(): void {
    this._body.freezeRotation = [true, true, true];
  }

  override update(): void {
    const held = (key: string) => (Keybord.isKeyDown(key) ? 1 : 0);
    const [, falling] = this._body.getLinearVelocity();
    const onFloor = !!PhysicsWorld.main?.raycast(this.transform.worldPosition, [0, -1, 0], 1.05, true, this.parent);
    const up = onFloor && Keybord.isKeyPressed(' ') ? this.jump : falling;
    this._body.setLinearVelocity([(held('d') - held('a')) * this.speed, up, (held('s') - held('w')) * this.speed]);
  }
}
```

## Look along a line

```ts
const hit = world.raycast([0, 10, 0], [0, -1, 0], 50);
if (hit) console.log(hit.entity.name, 'at', hit.distance, 'metres; the surface faces', hit.normal);
```

The last argument leaves an entity out, usually who is looking.

## In 2D

```ts
import RAPIER2D from '@dimforge/rapier2d-compat';
import { Rapier2DBackend } from 'omega-game-engine';

const flat = new PhysicsWorld(await Rapier2DBackend.load(RAPIER2D), { gravity: [0, -20, 0] });
flat.destroy(); // this page already has a world: a scene needs only one
```

Everything else is the same. Bodies keep their z.

## Good to know

- `world.timeScale` is slow motion, and `world.paused` stops it.
- Something small and fast goes through walls: turn on the body's `ccd`.
- `body.mass` in kilos, or let the colliders' `density` decide.
- `scene.physics` keeps a gravity of the scene's own, saved with it: pass `scene.physics.over(options)` to the world.
