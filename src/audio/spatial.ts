import { Smooth } from '../core/smooth';

/** Pure maths of 3D sound: how loud and from where, without any audio node. */

/** How the volume falls between the two distances. */
export type AudioRolloff = 'natural' | 'linear' | 'none';

/** Where somebody hears from. Directions are unit vectors. */
export interface ListenerPose {
  /** The listener's position in world space. */
  position: ArrayLike<number>;
  /** The direction the listener is facing (forward vector). */
  forward: ArrayLike<number>;
  /** The direction representing 'up' relative to the listener. */
  up: ArrayLike<number>;
}

/** What a sound's place in the world does to its volume. */
export interface SpatialSettings {
  /** 0 = the same everywhere, 1 = fully 3D. */
  spatial: number;
  /** Up to here the sound is at full volume. */
  minDistance: number;
  /** From here on it is not heard (except with the rolloff 'none'). */
  maxDistance: number;
  /** The method used to calculate volume falloff over distance. */
  rolloff: AudioRolloff;
  /** Louder in front of the emitter than behind it. */
  cone: boolean;
  /** Full volume inside this angle, in degrees (the whole opening). */
  coneInner: number;
  /** `coneVolume` outside this angle, in degrees (the whole opening). */
  coneOuter: number;
  /** Volume outside the cone, 0 to 1. */
  coneVolume: number;
}

/** The gains of a sound's three ways out, and the direction it comes from. */
export interface SpatialMix {
  /** Through the 3D panner. */
  panned: number;
  /** Straight out, the same in both ears. */
  direct: number;
  /** Factor of the reverb send. */
  send: number;
  /** In the listener's space: x right, y up, z back (Web Audio's axes). */
  position: [number, number, number];
}

/** How a sound is heard from where the listener stands. */
export class SpatialAudio {
  /**
   * Volume at a distance: 1 up to `minDistance`, 0 from `maxDistance` on.
   * 'natural' halves about every doubling of the distance, bent to reach 0 at the end.
   * @param distance The distance between the listener and the sound source.
   * @param minDistance The minimum distance where the sound is at full volume.
   * @param maxDistance The maximum distance where the sound is inaudible.
   * @param rolloff The method of volume falloff to use.
   * @returns The calculated gain factor (0 to 1).
   */
  static distanceGain(distance: number, minDistance: number, maxDistance: number, rolloff: AudioRolloff): number {
    if (rolloff === 'none') return 1;
    const min = Math.max(1e-3, minDistance);
    if (distance <= min) return 1;
    if (distance >= maxDistance) return 0;
    if (rolloff === 'linear') return 1 - (distance - min) / (maxDistance - min);
    const end = min / maxDistance;
    return (min / distance - end) / (1 - end);
  }

  /**
   * Volume at `angle` degrees from where the emitter points: 1 inside the inner
   * cone, `outside` outside the outer one, and in between in between.
   * @param angle The angle relative to the emitter's forward direction.
   * @param inner The angle defining the inner cone (full volume).
   * @param outer The angle defining the outer cone (transition starts).
   * @param outside The volume factor outside the outer cone.
   * @returns The calculated gain factor (0 to 1).
   */
  static coneGain(angle: number, inner: number, outer: number, outside: number): number {
    const from = Math.max(0, inner) / 2;
    const to = Math.max(from, outer / 2);
    if (angle <= from) return 1;
    if (angle >= to) return outside;
    return 1 + (outside - 1) * ((angle - from) / (to - from));
  }

  /**
   * A world offset seen by the listener, on Web Audio's axes (x right, y up, z back).
   * @param offset The vector from the listener to the sound source in world space.
   * @param forward The listener's forward direction vector (unit vector).
   * @param up The listener's up direction vector (unit vector).
   * @returns A tuple representing the offset in the listener's local coordinate system [right, up, back].
   */
  static toListenerSpace(offset: ArrayLike<number>, forward: ArrayLike<number>, up: ArrayLike<number>): [number, number, number] {
    const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const right = [
      forward[1] * up[2] - forward[2] * up[1],
      forward[2] * up[0] - forward[0] * up[2],
      forward[0] * up[1] - forward[1] * up[0],
    ];
    return [dot(offset, right), dot(offset, up), -dot(offset, forward)];
  }

  /**
   * Splits a sound at `position`, pointing along `direction`, between the 3D
   * panner and the direct way, as the listener hears it.
   * @param settings The spatial configuration settings for the sound.
   * @param position The world position of the sound emitter.
   * @param direction The direction the sound emitter is facing.
   * @param listener The current pose and orientation of the listener.
   * @returns A SpatialMix object containing the calculated gains and position relative to the listener.
   */
  static mix(settings: SpatialSettings, position: ArrayLike<number>, direction: ArrayLike<number>, listener: ListenerPose): SpatialMix {
    const offset = [position[0] - listener.position[0], position[1] - listener.position[1], position[2] - listener.position[2]];
    const distance = Math.hypot(offset[0], offset[1], offset[2]);
    const spatial = Smooth.clamp01(settings.spatial);
    let gain = SpatialAudio.distanceGain(distance, settings.minDistance, settings.maxDistance, settings.rolloff);
    if (settings.cone && distance > 1e-4) {
      const length = Math.hypot(direction[0], direction[1], direction[2]) || 1;
      const cos = -(offset[0] * direction[0] + offset[1] * direction[1] + offset[2] * direction[2]) / (distance * length);
      const angle = (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
      gain *= SpatialAudio.coneGain(angle, settings.coneInner, settings.coneOuter, settings.coneVolume);
    }
    // On top of the emitter the direction means nothing and would flip from ear to ear: blend to the centre.
    const near = Smooth.clamp01(distance / Math.max(1e-3, settings.minDistance * 0.5));
    return {
      panned: spatial * near * gain,
      direct: 1 - spatial + spatial * (1 - near) * gain,
      // The room's answer falls more slowly than the sound itself.
      send: 1 - spatial + spatial * Math.sqrt(gain),
      position: distance > 1e-4 ? SpatialAudio.toListenerSpace(offset, listener.forward, listener.up) : [0, 0, -1],
    };
  }
}