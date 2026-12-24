---
title: Keyboard, mouse, touch and gamepad
---

# Keyboard, mouse, touch and gamepad

`Engine.initialize(canvas)` starts listening. After that, ask in any `update` what is held down now. Your loop must call `InputFrame.clear()` at the end of each frame, as in [Getting started](getting-started.md), or what was pressed once stays pressed.

## Move with the keyboard

```ts
import { ClassMetadata, ClassType, Keybord, ScriptBehaviour } from 'omega-game-engine';

export class Walk extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Walk', type: ClassType.EntityBehaviour, path: 'Scripts' };

  speed = 4;

  override update(elapsed: number): void {
    const held = (...keys: string[]) => (keys.some((key) => Keybord.isKeyDown(key)) ? 1 : 0);
    const right = held('d', 'arrowright') - held('a', 'arrowleft');
    const back = held('s', 'arrowdown') - held('w', 'arrowup');
    const run = Keybord.isKeyDown('shift') ? 2 : 1;
    this.transform.translate(right * this.speed * run * elapsed, 0, back * this.speed * run * elapsed);
  }
}
```

| Call | True |
| :--- | :--- |
| `Keybord.isKeyDown(key)` | while the key is held |
| `Keybord.isKeyPressed(key)` | in the frame it went down: jump, fire |
| `Keybord.isKeyReleased(key)` | in the frame it came up |

Keys are named as in `KeyboardEvent.key`, in lower case: `'w'`, `' '`, `'shift'`, `'arrowleft'`. The class is spelt `Keybord`.

## The mouse

```ts
import { Mouse } from 'omega-game-engine';

export class LookAround extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'LookAround', type: ClassType.EntityBehaviour, path: 'Scripts' };

  degreesPerPixel = 0.2;

  override update(): void {
    if (!Mouse.isMouseButtonDown(2)) return; // 0 left, 1 middle, 2 right
    this.transform.rotate(0, -Mouse.getMouseMovement().x * this.degreesPerPixel, 0);
  }
}
```

`Mouse.getMousePosition()` gives where it is, and `Mouse.getMouseWheelDelta()` how much the wheel turned.

## Touch, and drags

`Pointer` treats the mouse, a pen and every finger the same way. It says when the interface took a press, so that a tap on a button does not also fire.

```ts
import { Pointer } from 'omega-game-engine';

const stop = Pointer.onUp((pointer) => {
  if (pointer.overUi) return;
  const distance = Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY);
  const { x, y } = Pointer.velocity(pointer);
  if (distance < 10) console.log('a tap at', pointer.x, pointer.y);
  else console.log('a swipe, at', x, y, 'pixels a second');
});

stop(); // when no longer needed; in a behaviour, this.own(stop)
```

`Pointer.active` has every finger on the screen now.

## Gamepads

```ts
import { GamepadManager } from 'omega-game-engine';

export class GamepadWalk extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'GamepadWalk', type: ClassType.EntityBehaviour, path: 'Scripts' };

  speed = 4;

  override update(elapsed: number): void {
    GamepadManager.update();
    const pad = GamepadManager.gamepads.find((gamepad) => gamepad);
    if (!pad) return;
    const still = (value: number) => (Math.abs(value) < 0.15 ? 0 : value); // sticks never rest at 0
    this.transform.translate(still(pad.axes[0]) * this.speed * elapsed, 0, still(pad.axes[1]) * this.speed * elapsed);
  }
}
```

## What is under the mouse

A camera turns a point of the screen into a line in the world. With [physics](physics.md), ask what it hits:

```ts
import { PhysicsWorld } from 'omega-game-engine';
import { vec2 } from 'gl-matrix';

function entityAt(x: number, y: number) {
  const box = canvas.getBoundingClientRect();
  const ray = camera.screenToWorldRay(vec2.fromValues(x - box.left, y - box.top), box.width, box.height);
  return PhysicsWorld.main?.raycast(ray.origin, ray.direction, 100)?.entity;
}
```

## Good to know

- While a menu made with [the interface](interface.md) is modal, the game gets neither keys nor presses.
- `CameraFlyBehaviour` on a camera flies around with the mouse and WASD: handy to look at a scene.
