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

/** What particles bounce on. */
export enum ParticleGround {
  /** A level floor, `height` from the entity: costs next to nothing. */
  Floor = 0,
  /** The colliders of the scene's physics. */
  Colliders = 1,
}

/** Particles that do not go through things. */
export interface ParticleCollisionSettings {
  enabled: boolean;
  ground: ParticleGround;
  /** How far above the entity the floor is (m); below 0, under it. */
  height: number;
  /** How much of their speed they bounce back with, 0 to 1. */
  bounce: number;
  /** How much of their speed along the ground a bounce takes, 0 to 1. */
  friction: number;
  /** How much of their life a bounce takes, 0 to 1: at 1 they die where they hit. */
  wear: number;
  /** How far from their middle they touch things, times their size. */
  radius: number;
  /** With colliders: the most of them that look ahead in a step. The others wait for their turn. */
  rays: number;
}

/** When a particle makes others. */
export enum ParticleMoment {
  Birth = 0,
  /** All along its life: `count` a second. */
  Life = 1,
  /** Each time it hits something (`collision`). */
  Bounce = 2,
  Death = 3,
}

/** Other particles that some of a particle's moments make: a rocket that bursts, drops that splash. */
export interface ParticleSubEmitter {
  when: ParticleMoment;
  /** The name of an entity under this one, with the system that makes them. It makes no others by itself. */
  entity: string;
  count: ParticleValue;
  /** How much of the particle's speed they start with, besides their own. */
  speed: number;
  /** They are of the colour the particle was born with, times their own. */
  color: boolean;
}

/** A ribbon behind each particle. */
export interface ParticleTrailSettings {
  enabled: boolean;
  /** Seconds of its way that it shows. */
  life: number;
  /** How many points it has: more for tight turns. */
  points: number;
  /** Its width from the particle to its end, times the size of the particle. */
  width: ParticleValue;
  /** Its colour from the particle to its end, as `ColorGradient` reads it, times the particle's. */
  gradient: number[];
  /** Fades away by itself when its particle dies, in place of going with it. */
  outlive: boolean;
  /** An image along it. Empty: a plain ribbon with soft edges. */
  textureUri: string;
  /** Adds light to what is behind it, in place of covering it. */
  additive: boolean;
  /** How bright it is: above 1 it glows, with bloom. */
  brightness: number;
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
  collision: ParticleCollisionSettings;
  trails: ParticleTrailSettings;
  subEmitters: ParticleSubEmitter[];
}

/** The settings of a new system: a soft fountain of white dots. */
export class ParticleDefaults {
  /** A row of `subEmitters` as it starts: a burst where each particle dies. */
  static subEmitter(entity = ''): ParticleSubEmitter {
    return { when: ParticleMoment.Death, entity, count: ParticleValues.constant(10), speed: 0, color: false };
  }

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
      collision: { enabled: false, ground: ParticleGround.Floor, height: 0, bounce: 0.4, friction: 0.2, wear: 0, radius: 0.5, rays: 200 },
      trails: {
        enabled: false, life: 0.5, points: 12, width: ParticleValues.curve([[0, 1], [1, 0]]), gradient: [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        outlive: true, textureUri: '', additive: false, brightness: 1,
      },
      subEmitters: [],
    };
  }
}
