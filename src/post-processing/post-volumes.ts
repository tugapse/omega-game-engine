import type { Camera } from '../entities/camera';
import type { Scene } from '../entities/scene';
import { POST_EFFECTS, PostLook, PostLooks } from './post-look';
import { PostProcessVolume } from './post-process-volume';

/** The look a scene's volumes give a camera. */
export class PostVolumes {
  /** All the volumes that count for the camera, one over the other; null with none. */
  static lookFor(scene: Scene, camera: Camera): PostLook | null {
    const found: { volume: PostProcessVolume; weight: number }[] = [];
    const eye = camera.transform.worldPosition;
    for (const entity of scene.objects) {
      if (!entity.active || !entity.show || !entity.behaviours.length) continue;
      for (const volume of entity.behaviours) {
        if (!(volume instanceof PostProcessVolume) || !volume.active) continue;
        const weight = volume.weightAt(eye);
        if (weight > 0 && POST_EFFECTS.some((name) => volume[name].enabled)) found.push({ volume, weight });
      }
    }
    if (!found.length) return null;
    // Those with the same priority stay in the scene's order.
    found.sort((a, b) => a.volume.priority - b.volume.priority);
    const look = PostLooks.neutral();
    for (const { volume, weight } of found)
      for (const name of POST_EFFECTS) if (volume[name].enabled) PostLooks.mix(look, name, volume[name], weight);
    return look;
  }
}
