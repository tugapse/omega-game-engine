---
title: Speed and quality
---

# Speed and quality

A game runs on phones and on desktop computers. Pick a quality that suits each, let the player change it, and know what costs.

## Pick a quality

```ts
import { RenderPipelineSettings, RenderQuality } from 'omega-game-engine';

const quality = RenderPipelineSettings.suggestedQuality(gl); // for this graphics card
scene.applyQuality(quality); // Low, Medium, High or Ultra
```

This changes the scene's own settings, which are saved with it. For an options menu, leave them alone and set the player's over them:

```ts
import { EngineQuality, ReflectionQuality } from 'omega-game-engine';

EngineQuality.host.shadows = false;
EngineQuality.host.renderScale = 0.75; // fewer pixels
EngineQuality.host.grassDensity = 0.5; // half of what the scene has
EngineQuality.host.reflections = ReflectionQuality.Sky;

EngineQuality.resetHost(); // as the scene was made
```

`renderScale`, `shadowDistance` and the grass and tree values multiply the scene's. The others take their place.

To hold a frame rate, let the engine draw fewer pixels when it falls behind:

```ts
const settings = scene.renderPipeline.settings;
settings.dynamicResolution = true;
settings.targetFrameRate.value = 60;
```

## See what costs

```ts
const { total, groups } = scene.renderPipeline.stats; // of the last frame
console.log(total.draws, 'draws,', total.triangles, 'triangles');
for (const group of groups) console.log(group.name, group.draws, group.triangles);
```

| If this is high | Try |
| :--- | :--- |
| Draws | [Instances](shapes-and-materials.md#many-of-the-same) for what repeats |
| Triangles | Simpler models, and grass and trees with a shorter `radius` or lower `density` |
| `shadows` | Fewer lights with shadows, or a shorter `shadowDistance` |
| Nothing, and it is still slow | Fewer pixels: a lower `renderScale` |

## In your behaviours

- Look for things in `onStart`, not in every `update`.
- Do not make new vectors each frame in what runs hundreds of times: keep one, and write in it.
- Turn off what is far away with `entity.active = false`.

```ts
import { ClassMetadata, ClassType, ScriptBehaviour } from 'omega-game-engine';
import { vec3 } from 'gl-matrix';

export class SleepWhenFar extends ScriptBehaviour {
  static metadata: ClassMetadata = { name: 'SleepWhenFar', type: ClassType.EntityBehaviour, path: 'Scripts' };

  distance = 60;
  private _wait = 0;

  override update(elapsed: number): void {
    this._wait -= elapsed;
    if (this._wait > 0) return;
    this._wait = 0.5; // twice a second is enough
    const here = camera.transform.worldPosition;
    for (const enemy of this.scene.getEntitiesByTag('enemy')) {
      enemy.active = vec3.distance(enemy.transform.worldPosition, here) < this.distance;
    }
  }
}
```

## Good to know

- What the camera does not see is not drawn, and needs nothing from you.
- A tab in the background gets no frames. When it is back, the scene takes one short step, not a huge one.
- `scene.destroy()` frees what the scene keeps on the graphics card. Call it when you leave a scene yourself.
