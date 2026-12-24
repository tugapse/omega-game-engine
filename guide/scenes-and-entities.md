---
title: Scenes and entities
---

# Scenes and entities

A scene is a list of entities, and an entity is a name, a place and what it does. To make a thing out of parts, put entities inside one another: they move together.

## Place, turn and size

Every entity has a `Transform`. What is *local* is measured from its parent, and what is *world* from the centre of the scene.

```ts
import { Color, CubePrimitive } from 'omega-game-engine';

const crate = addMesh('Crate', new CubePrimitive(1), new Color(0.7, 0.5, 0.3));
crate.transform.setLocalPosition(2, 0.5, 0);
crate.transform.setLocalRotation(0, 45, 0); // degrees, about x, y and z
crate.transform.setLocalScale(1, 2, 1);

crate.transform.translate(0, 0, 1); // from where it is
crate.transform.rotate(0, 10, 0);
crate.transform.lookAt([0, 0, 0]);

const [x, y, z] = crate.transform.worldPosition;
const ahead = crate.transform.forward; // also right, up, back, left and down
```

Change a transform with these methods. Writing in the arrays it gives, as in `localPosition[0] = 1`, moves nothing until `setDirty(true)`.

## Entities inside entities

```ts
import { SceneEntity } from 'omega-game-engine';

const car = new SceneEntity('Car');
scene.addEntity(car);

const wheel = addMesh('Wheel', new CubePrimitive(0.5), new Color(0.1, 0.1, 0.1));
wheel.transform.setParent(car.transform);
wheel.transform.setLocalPosition(1, 0.25, 1.4);

car.transform.setLocalPosition(10, 0, 0); // the wheel comes along
```

Add both to the scene: the parent only says where the child is.

## Find entities

```ts
const player = scene.getEntitieByName('Player');
const enemies = scene.getEntitiesByTag('enemy'); // entity.tag
const part = car.findChild('Wheel');
const everything = car.descendants();
```

To find what entities *do*, such as every door of the scene, use `Scene.findBehaviours`.

## Hide, stop and remove

| Do this | And it |
| :--- | :--- |
| `entity.show = false` | is not drawn, and goes on working |
| `entity.setShown(false)` | the same, with everything inside it |
| `entity.active = false` | is not drawn and does not update |
| `scene.removeTree(entity)` | leaves the scene, with everything inside it |

```ts
crate.show = false;
car.setShown(false);
scene.removeTree(car);
```

## Good to know

- `getEntitieByName` and `getEntitieByUuid` are spelt that way.
- Names may repeat: `getEntitieByName` gives the first one. `entity.uuid` never repeats.
- To make many copies of a thing, use a [prefab](prefabs-and-saving.md).
