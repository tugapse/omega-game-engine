// When each reflection probe has to photograph again.
import { vec3 } from 'gl-matrix';
import { Culling } from '../core/render/culling';
import { RendererBehaviour } from '../behaviours/renderer/renderer-behaviour';
import type { SceneEntity } from '../entities/entity';
import { ProbeUpdate, ReflectionProbe } from './reflection-probe';

/** A scene counts as loaded when nothing new appeared for this long, and at the latest after the second (ms). */
const QUIET = 3000, LATEST = 30000;

/** How often it looks at what has loaded (ms). */
const LOOK = 500;

const size = vec3.create();

interface Taken {
  /** How the probe was when its last photographs were planned. */
  shape: string;
  at: number;
  frame: number;
  /** What had loaded then. */
  loaded: number;
}

/** Follows the probes of one scene. */
export class ProbeSchedule {
  private readonly taken = new WeakMap<ReflectionProbe, Taken>();
  private started: number | null = null;
  private loaded = 0;
  private looked = -Infinity;
  private changed = 0;
  private frames = 0;

  /** Counts a frame. */
  frame(): void {
    this.frames++;
  }

  /**
   * The probe to photograph now, or null.
   * Of several that are due, the one that has waited longest.
   * @param now The time (ms).
   * @param planes The view's frustum.
   */
  next(probes: readonly ReflectionProbe[], entities: readonly SceneEntity[], now: number, planes: Float32Array): ReflectionProbe | null {
    if (!probes.length) return null;
    this.look(entities, now);
    let next: ReflectionProbe | null = null, oldest = Infinity;
    for (const probe of probes) {
      const frame = this.taken.get(probe)?.frame ?? -1;
      if (frame < oldest && this.due(probe, now, planes)) [next, oldest] = [probe, frame];
    }
    return next;
  }

  /** Notes that a probe's photographs are being taken. */
  begin(probe: ReflectionProbe, now: number): void {
    probe.requested = false;
    this.taken.set(probe, { shape: ProbeSchedule.shapeOf(probe), at: now, frame: this.frames, loaded: this.loaded });
  }

  private due(probe: ReflectionProbe, now: number, planes: Float32Array): boolean {
    if (probe.requested) return true;
    if (probe.updateMode === ProbeUpdate.Script) return false;
    const last = this.taken.get(probe);
    if (!last) return true;
    if (last.shape !== ProbeSchedule.shapeOf(probe)) return true;
    if (last.loaded !== this.loaded && now - last.at >= LOOK) return true;
    return probe.updateMode === ProbeUpdate.Frames && this.frames - last.frame >= probe.everyFrames.value && ProbeSchedule.inSight(probe, planes);
  }

  private static inSight(probe: ReflectionProbe, planes: Float32Array): boolean {
    const radius = vec3.length(probe.size(size)) / 2 + probe.blend.value;
    return Culling.sphereInFrustum(planes, probe.parent.transform.worldPosition, radius);
  }

  /** Counts what can be seen, until the scene has loaded: after that, things that come and go are the game's. */
  private look(entities: readonly SceneEntity[], now: number): void {
    this.started ??= this.changed = now;
    if (now - this.looked < LOOK || now - this.changed > QUIET || now - this.started > LATEST) return;
    this.looked = now;
    const loaded = entities.filter((e) => ProbeSchedule.isIn(e)).length;
    if (loaded === this.loaded) return;
    this.loaded = loaded;
    this.changed = now;
  }

  /** Whether an entity has all it needs to be drawn. */
  private static isIn(entity: SceneEntity): boolean {
    const renderer = entity.getBehaviour(RendererBehaviour);
    if (!renderer?.shader?._shaderProgram || !renderer.mesh?.meshData) return false;
    const { mainTex } = (renderer.shader.material ?? {}) as { mainTex?: { isImageLoaded?: boolean } };
    return !mainTex || !!mainTex.isImageLoaded;
  }

  /** What its photographs depend on. */
  private static shapeOf(probe: ReflectionProbe): string {
    const eye = vec3.clone(probe.parent.transform.worldPosition);
    return [...eye].map((v) => v.toFixed(3)).join() + `|${probe.resolution}|${probe.range.value}`;
  }
}
