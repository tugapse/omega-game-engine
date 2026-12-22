import {
  ANY_STATE,
  AnimatorCondition,
  AnimatorControllerData,
  AnimatorParameter,
  AnimatorState,
  AnimatorTransition,
} from './animator-controller';

/** The values of a controller's parameters while it runs; a trigger is true while set. */
export type AnimatorParameterValues = Map<string, number | boolean>;

/**
 * Runs a controller: holds the parameter values and the current state, and says which
 * transition to take. It does not play clips: the Animator does, from what it returns. Pure.
 */
export class AnimatorStateMachine {
  /** The parameter values, by name. */
  readonly values: AnimatorParameterValues = new Map();
  private current: AnimatorState | null = null;

  constructor(private data: AnimatorControllerData) {
    this.resetValues();
  }

  /** The controller it runs. */
  get controller(): AnimatorControllerData {
    return this.data;
  }

  /** The current state, or null before `enter`. */
  get state(): AnimatorState | null {
    return this.current;
  }

  /**
   * Runs another controller (an edited one), keeping the values of the parameters it still has
   * and the current state if it is still there.
   */
  replace(data: AnimatorControllerData): void {
    const old = new Map(this.values);
    this.data = data;
    this.resetValues();
    for (const p of data.parameters) if (old.has(p.name) && typeof old.get(p.name) === typeof p.default) this.values.set(p.name, old.get(p.name)!);
    this.current = this.current ? (this.find(this.current.name) ?? null) : null;
  }

  /** Puts every parameter back to its default (triggers unset). */
  resetValues(): void {
    this.values.clear();
    for (const p of this.data.parameters) this.values.set(p.name, p.type === 'trigger' ? false : p.default);
  }

  /** Enters a state by name (the default one when none is given). */
  enter(name = this.data.defaultState): AnimatorState | null {
    this.current = this.find(name) ?? null;
    return this.current;
  }

  /** A state by name. */
  find(name: string): AnimatorState | undefined {
    return this.data.states.find((s) => s.name === name);
  }

  /** A parameter by name. */
  parameter(name: string): AnimatorParameter | undefined {
    return this.data.parameters.find((p) => p.name === name);
  }

  /**
   * Sets a parameter: a number for a float, true/false for a bool and a trigger.
   * @returns False when the controller has no such parameter.
   */
  set(name: string, value: number | boolean): boolean {
    const p = this.parameter(name);
    if (!p) return false;
    this.values.set(name, p.type === 'float' ? Number(value) || 0 : Boolean(value));
    return true;
  }

  /**
   * The transition to take now, or null to stay. "Any state" transitions are checked first
   * (never to the state it is in), then the current state's, in their order; the first whose
   * exit time has passed and whose conditions all hold wins. The triggers it used are unset.
   * @param normalizedTime How much of the current clip has played (1: once through).
   */
  next(normalizedTime: number): AnimatorTransition | null {
    const from = this.current?.name;
    if (from === undefined) return null;
    const candidates = [
      ...this.data.transitions.filter((t) => t.from === ANY_STATE && t.to !== from),
      ...this.data.transitions.filter((t) => t.from === from),
    ];
    for (const t of candidates) {
      if (t.exitTime !== null && normalizedTime < t.exitTime) continue;
      // A transition with neither conditions nor exit time would be taken at once, every frame.
      if (t.exitTime === null && !t.conditions.length) continue;
      if (!t.conditions.every((c) => this.holds(c))) continue;
      for (const c of t.conditions) if (c.mode === 'trigger') this.values.set(c.parameter, false);
      this.current = this.find(t.to) ?? this.current;
      return t;
    }
    return null;
  }

  /** Whether a condition holds now. */
  holds(c: AnimatorCondition): boolean {
    const v = this.values.get(c.parameter);
    switch (c.mode) {
      case 'greater':
        return typeof v === 'number' && v > c.value;
      case 'less':
        return typeof v === 'number' && v < c.value;
      case 'true':
      case 'trigger':
        return v === true;
      case 'false':
        return v === false;
    }
  }
}
