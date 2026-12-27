// What a particle system is made of, as plain data: what a scene saves and an editor changes.
import { Color } from '../core/color';
import { ParticleValue, ParticleValues } from './particle-value';

/** Where the particles live once they are born. */
export enum ParticleSpace {
  /** With the entity: they move when it does. */
  Local = 0,
  /** In the world: they stay behind. */
  World = 1,
}

/** Where they are born, and which way they go. */
export enum ParticleShapeType {
  /** In one place, every way. */
  Point = 0,
  /** In a ball, outwards. */
  Sphere = 1,
  /** In the upper half of a ball, outwards. */
  Hemisphere = 2,
  /** In a disc, upwards and opening. */
  Cone = 3,
  /** In a box, upwards. */
  Box = 4,
  /** In a disc, outwards along it. */
  Circle = 5,
  /** Along a line, upwards. */
  Edge = 6,
}

/** The values each particle is born with. Curves go along the system's own time. */
export interface ParticleStart {
  /** Seconds they last. */
  life: ParticleValue;
  /** Metres a second. */
  speed: ParticleValue;
  /** Metres. */
  size: ParticleValue;
  /** Degrees about each axis. Images only turn about z. */
  turnX: ParticleValue;
  turnY: ParticleValue;
  turnZ: ParticleValue;
  /** Degrees a second about each axis. */
  spinX: ParticleValue;
  spinY: ParticleValue;
  spinZ: ParticleValue;
  color: Color;
  /** With `twoColors`, each particle has a colour between the two. */
  color2: Color;
  twoColors: boolean;
}

/** Many particles at once. */
export interface ParticleBurst {
  /** Seconds since the system's start. */
  time: number;
  count: ParticleValue;
  /** How many times, `interval` seconds apart. */
  cycles: number;
  interval: number;
}

export interface ParticleEmission {
  /** Particles a second. */
  rate: ParticleValue;
  /** Particles for every metre the entity moves. */
  perMetre: number;
  bursts: ParticleBurst[];
}

export interface ParticleShape {
  type: ParticleShapeType;
  /** Of balls and discs (m). */
  radius: number;
  /** How much a cone opens, in degrees from its middle. */
  angle: number;
  /** Of boxes; x is the length of an edge (m). */
  width: number;
  height: number;
  depth: number;
  /** Only from the outside of the shape. */
  surface: boolean;
  /** How much of the direction is by chance, 0 to 1. */
  randomness: number;
  /** All in the XY plane, for 2D. */
  flat: boolean;
}

export interface ParticleForces {
  /** 1 falls as things do on Earth; below 0 it rises. */
  gravity: number;
  /** A steady push (m/s²), along the axes of the space the particles are in. */
  push: { x: number; y: number; z: number };
  /** How quickly they lose speed. */
  drag: number;
}

/** The size along the life, times the one they were born with. */
export interface ParticleSizeOverLife {
  enabled: boolean;
  size: ParticleValue;
}

/** The colour along the life, times the one they were born with. */
export interface ParticleColorOverLife {
  enabled: boolean;
  /** As `ColorGradient` reads it. */
  gradient: number[];
}

/** A wind that turns from place to place: smoke curls, dust wanders. */
export interface ParticleNoiseSettings {
  enabled: boolean;
  /** The most it moves them (m/s). */
  strength: number;
  /** How far apart (m) it blows another way. */
  size: number;
  /** How quickly it changes. */
  speed: number;
}

/** Which picture of an image with many they show. */
export enum ParticleFramePlay {
  /** All of them along the life. */
  Life = 0,
  /** So many a second. */
  Rate = 1,
  /** One by chance, the same all their life. */
  Chance = 2,
}

/** An image with many pictures, in columns and rows, from the top left. */
export interface ParticleFrames {
  columns: number;
  rows: number;
  play: ParticleFramePlay;
  /** How many times along the life. */
  cycles: number;
  /** Pictures a second. */
  rate: number;
  /** Each picture turns slowly into the next. */
  blend: boolean;
}

/** Everything the simulation reads. */
export interface ParticleSettings {
  /** Seconds a round takes. */
  duration: number;
  loop: boolean;
  /** Starts as if it had been going for a round. */
  prewarm: boolean;
  /** Seconds before the first particle. */
  delay: number;
  maxParticles: number;
  space: ParticleSpace;
  /** The same number gives the same particles; 0 is another every time. */
  seed: number;
  start: ParticleStart;
  emission: ParticleEmission;
  shape: ParticleShape;
  forces: ParticleForces;
  sizeOverLife: ParticleSizeOverLife;
  colorOverLife: ParticleColorOverLife;
  noise: ParticleNoiseSettings;
  frames: ParticleFrames;
}

/** The settings of a new system: a soft fountain of white dots. */
export class ParticleDefaults {
  static settings(): ParticleSettings {
    const none = () => ParticleValues.constant(0);
    return {
      duration: 5, loop: true, prewarm: false, delay: 0, maxParticles: 1000, space: ParticleSpace.Local, seed: 0,
      start: {
        life: ParticleValues.constant(3), speed: ParticleValues.constant(2), size: ParticleValues.constant(0.2),
        turnX: none(), turnY: none(), turnZ: none(), spinX: none(), spinY: none(), spinZ: none(),
        color: new Color(1, 1, 1, 1), color2: new Color(1, 1, 1, 1), twoColors: false,
      },
      emission: { rate: ParticleValues.constant(20), perMetre: 0, bursts: [] },
      shape: { type: ParticleShapeType.Cone, radius: 0.2, angle: 15, width: 1, height: 1, depth: 1, surface: false, randomness: 0, flat: false },
      forces: { gravity: 0, push: { x: 0, y: 0, z: 0 }, drag: 0 },
      sizeOverLife: { enabled: false, size: ParticleValues.curve([[0, 1], [1, 0]]) },
      colorOverLife: { enabled: false, gradient: [0, 1, 1, 1, 1, 1, 1, 1, 1, 0] },
      noise: { enabled: false, strength: 1, size: 1, speed: 0.5 },
      frames: { columns: 1, rows: 1, play: ParticleFramePlay.Life, cycles: 1, rate: 12, blend: false },
    };
  }
}
