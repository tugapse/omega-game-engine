---
title: Models and animation
---

# Models and animation

Bring characters and props made in Blender or another program, play their animations, and move from one to the next.

## Put a model in the scene

```ts
import { Animator, ModelInstantiator } from 'omega-game-engine';

const robot = await ModelInstantiator.instantiate(gl, 'models/robot.fbx', {
  name: 'Robot',
  scene,
  scale: 1,
  collider: 'box', // or 'convexHull', or 'none'
});
robot.root.transform.setLocalPosition(0, 0, 0);
if (robot.missingTextures.length) console.warn('not found:', robot.missingTextures);
```

FBX 7 and COLLADA (`.dae`) files work. The model comes as entities inside `root`, in metres. Its bones are entities too: put a sword inside the hand, and it follows.

## Play its animations

```ts
const animator = robot.root.getBehaviour(Animator);
if (animator) {
  await animator.whenLoaded();
  console.log(animator.clipNames);
  animator.play('Idle');
  animator.crossFade('Run', 0.3); // in 0.3 seconds
  animator.crossFade('Jump', 0.1, { loop: false });
}
```

| Member of `Animator` | What it does |
| :--- | :--- |
| `speed` | 1 is as made, 0.5 is half as fast |
| `inPlace` | Keeps the character where it is, for animations that walk away |
| `time` | Where in the clip it is, in seconds. Set it to go there |
| `onFinished` and `onLoop` | Tell when a clip ends or starts again |
| `isPlaying(name)` | Whether that clip plays |

Clips in files of their own, such as those of Mixamo without skin, play on any model whose bones have the same names. Add them to `clipUris`, as `run.fbx#anim/0`, and call `reloadClips()`.

## Let a map choose the clip

An animator controller has the states of a character, and when it goes from one to another. The game only says how things are.

```ts
import { AnimatorControllers, ClassMetadata, ClassType, Keybord, ScriptBehaviour } from 'omega-game-engine';

const map = AnimatorControllers.empty();
map.parameters = [
  { name: 'speed', type: 'float', default: 0 },
  { name: 'jump', type: 'trigger', default: false },
];
map.states = [
  AnimatorControllers.state('Idle', 'Idle'), // the state, and the clip it plays
  AnimatorControllers.state('Run', 'Run'),
  { ...AnimatorControllers.state('Jump', 'Jump'), loop: false },
];
map.defaultState = 'Idle';
map.transitions = [
  { from: 'Idle', to: 'Run', duration: 0.2, exitTime: null, conditions: [{ parameter: 'speed', mode: 'greater', value: 0.1 }] },
  { from: 'Run', to: 'Idle', duration: 0.2, exitTime: null, conditions: [{ parameter: 'speed', mode: 'less', value: 0.1 }] },
  { from: '*', to: 'Jump', duration: 0.1, exitTime: null, conditions: [{ parameter: 'jump', mode: 'trigger', value: 0 }] },
  { from: 'Jump', to: 'Idle', duration: 0.2, exitTime: 1, conditions: [] }, // when it is over
];
animator?.useController(map);

export class Moves extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'Moves', type: ClassType.EntityBehaviour, path: 'Scripts' };

  override update(): void {
    const animator = this.parent.getBehaviour(Animator);
    animator?.set('speed', Keybord.isKeyDown('w') ? 1 : 0);
    if (Keybord.isKeyPressed(' ')) animator?.trigger('jump');
  }
}
```

The Omega Editor draws this map, and saves it with the animator.

## Animate anything with keys

A clip can also be made of keys: values at moments, for any field of an entity and of what is inside it.

```ts
import { AnimationClipFile, Color, CubePrimitive } from 'omega-game-engine';

const lift = addMesh('Lift', new CubePrimitive(1), new Color(0.8, 0.7, 0.3));

const data = AnimationClipFile.empty('Up and down');
data.duration = 4;
data.loop = true;
data.tracks = [{
  path: [], // the entity itself; ['Door', 'Handle'] is one inside it
  component: 'Transform',
  property: 'position',
  keys: [
    { time: 0, value: [0, 0, 0], ease: 'smooth' },
    { time: 2, value: [0, 3, 0], ease: 'smooth' },
    { time: 4, value: [0, 0, 0], ease: 'smooth' },
  ],
}];

const liftAnimator = new Animator();
lift.addBehaviour(liftAnimator);
liftAnimator.addClip(AnimationClipFile.toClip(data));
liftAnimator.play('Up and down');
```

`AnimationClipFile.write` gives the text of an `.anim` file, as the editor's Animation panel saves it. An animator plays such files when their address is in `clipUris`.

## Good to know

- The scene saves where the model's file is, never its vertices.
- Animations move things only while the scene runs.
- To use a model many times, make it a [prefab](prefabs-and-saving.md) with `Prefabs.fromModel`.
