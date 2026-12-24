// What an animation made in the editor is: the keys of properties of an entity
// and of what is under it. Plain data, as the `.anim` file holds it.

/** A key's value: a number, a switch, a text, or the parts of a vector, an angle or a colour. */
export type TrackValue = number | boolean | string | number[];

/** How a key goes to the next one. */
export type KeyEase = 'step' | 'linear' | 'smooth' | 'easeIn' | 'easeOut';

/** A value at a time. */
export interface AnimationKey {
  /** Seconds from the clip's start. */
  time: number;
  value: TrackValue;
  /** From this key to the next. */
  ease: KeyEase;
}

/** The keys of one property. */
export interface AnimationTrack {
  /** Names from the Animator's entity down to the animated one; empty is the Animator's own. */
  path: string[];
  /** 'Transform', 'Entity' (the entity's own fields: a light's colour, `active`) or a behaviour's class name. */
  component: string;
  /** The field, with dots for one inside another: 'position', 'opacity', 'shader.material.color'. */
  property: string;
  /** In order of time. */
  keys: AnimationKey[];
}

/** The component of a track on the entity's place. */
export const TRANSFORM_COMPONENT = 'Transform';
/** The component of a track on the entity's own fields. */
export const ENTITY_COMPONENT = 'Entity';
