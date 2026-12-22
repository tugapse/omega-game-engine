/**
 * An animator controller: the states an Animator can be in (each plays a clip), the
 * transitions between them, and the parameters their conditions read. Plain JSON, saved with
 * the Animator.
 */

/** What a parameter holds: a number, a switch, or a one-shot signal used by one transition. */
export type AnimatorParameterType = 'float' | 'bool' | 'trigger';

/** A value a script sets and transitions read. */
export interface AnimatorParameter {
  name: string;
  type: AnimatorParameterType;
  /** The value it starts with (a trigger starts unset). */
  default: number | boolean;
}

/** One state: a clip, how fast and whether it loops. */
export interface AnimatorState {
  name: string;
  /** The name of one of the Animator's clips. */
  clip: string;
  /** Multiplies the Animator's speed while in this state. */
  speed: number;
  loop: boolean;
  /** Where the editor draws it. */
  position: { x: number; y: number };
}

/**
 * What a condition checks: a float above or below `value`, a bool true or false, or a trigger
 * that is set.
 */
export type AnimatorConditionMode = 'greater' | 'less' | 'true' | 'false' | 'trigger';

/** One test on a parameter. */
export interface AnimatorCondition {
  parameter: string;
  mode: AnimatorConditionMode;
  /** For greater and less. */
  value: number;
}

/** The state a transition leaves from "any": it can be taken whatever the current state is. */
export const ANY_STATE = '*';

/** A way from one state to another, taken when all its conditions hold. */
export interface AnimatorTransition {
  /** A state's name, or ANY_STATE. */
  from: string;
  to: string;
  /** Seconds the two clips are blended. */
  duration: number;
  /**
   * When set, the transition waits until this fraction of the current clip has played
   * (0.9: near its end; above 1: after more than one loop). Null: at any time.
   */
  exitTime: number | null;
  /** All must hold; none: only the exit time decides. */
  conditions: AnimatorCondition[];
}

/** A whole controller. */
export interface AnimatorControllerData {
  parameters: AnimatorParameter[];
  states: AnimatorState[];
  /** The state entered when the Animator starts. */
  defaultState: string;
  transitions: AnimatorTransition[];
}

/** Making and reading controllers. Pure. */
export class AnimatorControllers {
  /** A controller with nothing in it. */
  static empty(): AnimatorControllerData {
    return { parameters: [], states: [], defaultState: '', transitions: [] };
  }

  /**
   * A controller with a state for each clip, laid out in a grid. The default state is "Idle"
   * when a clip has that name (any case), else the first.
   */
  static fromClips(clipNames: readonly string[]): AnimatorControllerData {
    const states = clipNames.map((clip, i) => AnimatorControllers.state(clip, clip, { x: 60 + (i % 4) * 200, y: 60 + Math.floor(i / 4) * 120 }));
    const idle = states.find((s) => s.name.toLowerCase() === 'idle');
    return { ...AnimatorControllers.empty(), states, defaultState: (idle ?? states[0])?.name ?? '' };
  }

  /** A state playing `clip`, at normal speed and looping. */
  static state(name: string, clip: string, position = { x: 0, y: 0 }): AnimatorState {
    return { name, clip, speed: 1, loop: true, position: { ...position } };
  }

  /** A transition with no conditions, blending in 0.25 s. */
  static transition(from: string, to: string): AnimatorTransition {
    return { from, to, duration: 0.25, exitTime: null, conditions: [] };
  }

  /** The condition modes a parameter type takes. */
  static modesFor(type: AnimatorParameterType): AnimatorConditionMode[] {
    if (type === 'float') return ['greater', 'less'];
    if (type === 'bool') return ['true', 'false'];
    return ['trigger'];
  }

  /**
   * A controller read from saved JSON, with what is missing filled in and what is broken left
   * out (a transition to a state that does not exist, a condition on a missing parameter).
   * @returns Null when there is no controller.
   */
  static normalize(json: unknown): AnimatorControllerData | null {
    if (!json || typeof json !== 'object') return null;
    const raw = json as Partial<AnimatorControllerData>;
    const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    const types: AnimatorParameterType[] = ['float', 'bool', 'trigger'];

    const parameters: AnimatorParameter[] = [];
    for (const p of Array.isArray(raw.parameters) ? raw.parameters : []) {
      const name = str(p?.name);
      if (!name || parameters.some((q) => q.name === name)) continue;
      const type = types.includes(p.type) ? p.type : 'float';
      const value = type === 'float' ? num(p.default, 0) : type === 'bool' ? p.default === true : false;
      parameters.push({ name, type, default: value });
    }

    const states: AnimatorState[] = [];
    for (const s of Array.isArray(raw.states) ? raw.states : []) {
      const name = str(s?.name);
      if (!name || name === ANY_STATE || states.some((q) => q.name === name)) continue;
      states.push({
        name,
        clip: str(s.clip) || name,
        speed: num(s.speed, 1),
        loop: s.loop !== false,
        position: { x: num(s.position?.x, 0), y: num(s.position?.y, 0) },
      });
    }
    const stateNames = new Set(states.map((s) => s.name));
    const byName = new Map(parameters.map((p) => [p.name, p]));

    const transitions: AnimatorTransition[] = [];
    for (const t of Array.isArray(raw.transitions) ? raw.transitions : []) {
      const from = str(t?.from);
      const to = str(t?.to);
      if (!stateNames.has(to) || !(from === ANY_STATE || stateNames.has(from))) continue;
      const conditions: AnimatorCondition[] = [];
      for (const c of Array.isArray(t.conditions) ? t.conditions : []) {
        const parameter = byName.get(str(c?.parameter));
        if (!parameter) continue;
        const modes = AnimatorControllers.modesFor(parameter.type);
        conditions.push({ parameter: parameter.name, mode: modes.includes(c.mode) ? c.mode : modes[0], value: num(c.value, 0) });
      }
      transitions.push({
        from,
        to,
        duration: Math.max(0, num(t.duration, 0.25)),
        exitTime: typeof t.exitTime === 'number' && Number.isFinite(t.exitTime) ? Math.max(0, t.exitTime) : null,
        conditions,
      });
    }

    const defaultState = stateNames.has(str(raw.defaultState)) ? str(raw.defaultState) : (states[0]?.name ?? '');
    return { parameters, states, defaultState, transitions };
  }

  /** A deep copy, safe to change. */
  static clone(data: AnimatorControllerData): AnimatorControllerData {
    return JSON.parse(JSON.stringify(data));
  }
}
