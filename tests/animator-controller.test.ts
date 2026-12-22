import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { SceneEntity } from '../src/entities/entity';
import { Animator } from '../src/animation/animator';
import { AnimationClip } from '../src/animation/animation-clip';
import { ANY_STATE, AnimatorControllerData, AnimatorControllers } from '../src/animation/controller/animator-controller';
import { AnimatorStateMachine } from '../src/animation/controller/animator-state-machine';

/** Idle ↔ Walk on speed, any → Jump on a trigger, Jump → Idle near its end. */
function locomotion(): AnimatorControllerData {
  const c = AnimatorControllers.fromClips(['Walk', 'Idle', 'Jump']);
  c.parameters = [
    { name: 'speed', type: 'float', default: 0 },
    { name: 'jump', type: 'trigger', default: false },
    { name: 'grounded', type: 'bool', default: true },
  ];
  c.states.find((s) => s.name === 'Jump')!.loop = false;
  c.transitions = [
    { ...AnimatorControllers.transition('Idle', 'Walk'), conditions: [{ parameter: 'speed', mode: 'greater', value: 0.1 }] },
    { ...AnimatorControllers.transition('Walk', 'Idle'), conditions: [{ parameter: 'speed', mode: 'less', value: 0.1 }] },
    { ...AnimatorControllers.transition(ANY_STATE, 'Jump'), conditions: [{ parameter: 'jump', mode: 'trigger', value: 0 }, { parameter: 'grounded', mode: 'true', value: 0 }] },
    { ...AnimatorControllers.transition('Jump', 'Idle'), exitTime: 0.9 },
  ];
  return c;
}

describe('AnimatorControllers', () => {
  it('makes a state per clip, Idle first to play when there is one', () => {
    const c = AnimatorControllers.fromClips(['Run', 'idle', 'Walk']);
    expect(c.states.map((s) => s.name)).toEqual(['Run', 'idle', 'Walk']);
    expect(c.defaultState).toBe('idle');
    expect(new Set(c.states.map((s) => `${s.position.x},${s.position.y}`)).size).toBe(3);
  });

  it('reads saved data, leaving out what points at nothing', () => {
    const c = AnimatorControllers.normalize({
      parameters: [{ name: 'speed', type: 'float', default: 2 }, { name: 'speed', type: 'bool' }, { name: 'x', type: 'weird' }],
      states: [{ name: 'Idle' }, { name: 'Idle' }, { name: '*' }],
      defaultState: 'Gone',
      transitions: [
        { from: 'Idle', to: 'Gone' },
        { from: '*', to: 'Idle', conditions: [{ parameter: 'speed', mode: 'true' }, { parameter: 'nope', mode: 'greater' }] },
      ],
    })!;
    expect(c.parameters).toEqual([{ name: 'speed', type: 'float', default: 2 }, { name: 'x', type: 'float', default: 0 }]);
    expect(c.states.map((s) => [s.name, s.clip, s.speed, s.loop])).toEqual([['Idle', 'Idle', 1, true]]);
    expect(c.defaultState).toBe('Idle');
    expect(c.transitions).toEqual([{ from: '*', to: 'Idle', duration: 0.25, exitTime: null, conditions: [{ parameter: 'speed', mode: 'greater', value: 0 }] }]);
    expect(AnimatorControllers.normalize(null)).toBeNull();
  });
});

describe('AnimatorStateMachine', () => {
  it('follows conditions, any-state transitions and exit times, using each trigger once', () => {
    const m = new AnimatorStateMachine(locomotion());
    expect(m.enter()?.name).toBe('Idle');
    expect(m.next(0)).toBeNull();
    m.set('speed', 1);
    expect(m.next(0.3)?.to).toBe('Walk');
    expect(m.next(0.3)).toBeNull();

    m.set('jump', true);
    m.set('grounded', false);
    expect(m.next(0)).toBeNull(); // not grounded
    m.set('grounded', true);
    expect(m.next(0)?.to).toBe('Jump');
    expect(m.values.get('jump')).toBe(false);
    expect(m.next(0.5)).toBeNull(); // the jump plays on
    m.set('speed', 0);
    expect(m.next(0.95)?.to).toBe('Idle');
  });

  it('never takes a transition with neither conditions nor exit time, nor any-state into the same state', () => {
    const c = AnimatorControllers.fromClips(['Idle', 'Walk']);
    c.parameters = [{ name: 'go', type: 'bool', default: true }];
    c.transitions = [AnimatorControllers.transition('Idle', 'Walk'), { ...AnimatorControllers.transition(ANY_STATE, 'Idle'), conditions: [{ parameter: 'go', mode: 'true', value: 0 }] }];
    const m = new AnimatorStateMachine(c);
    m.enter('Idle');
    expect(m.next(5)).toBeNull();
  });

  it('keeps values and state when the controller is edited', () => {
    const m = new AnimatorStateMachine(locomotion());
    m.enter('Walk');
    m.set('speed', 3);
    const edited = locomotion();
    edited.parameters.push({ name: 'crouch', type: 'bool', default: true });
    m.replace(edited);
    expect([m.state?.name, m.values.get('speed'), m.values.get('crouch')]).toEqual(['Walk', 3, true]);
  });
});

describe('Animator with a controller', () => {
  const channel = (from: number, to: number) => [{ target: 'Hips', property: 'translation' as const, interpolation: 'LINEAR' as const, times: Float32Array.from([0, 1]), values: Float32Array.from([from, 0, 0, to, 0, 0]) }];

  function rig() {
    const root = new SceneEntity('Hero');
    const hips = new SceneEntity('Hips');
    hips.transform.setParent(root.transform);
    const animator = new Animator();
    root.addBehaviour(animator);
    animator.addClip(new AnimationClip('Idle', channel(0, 0)));
    animator.addClip(new AnimationClip('Walk', channel(0, 4)));
    animator.addClip(new AnimationClip('Jump', channel(9, 9)));
    animator.useController(locomotion());
    return { hips, animator };
  }

  it('plays the clips its parameters choose, blending them', () => {
    const { hips, animator } = rig();
    const states: string[] = [];
    animator.onStateChanged.subscribe((s) => states.push(s));
    expect(animator.enterState('Idle', 0)).toBe(true);
    animator.advance(0.1);
    expect(animator.currentClip?.name).toBe('Idle');

    animator.set('speed', 2);
    animator.advance(0.1); // starts the blend to Walk
    expect(animator.state).toBe('Walk');
    animator.advance(0.5); // blend over: walking
    expect(hips.transform.localPosition[0]).toBeGreaterThan(1);

    animator.trigger('jump');
    animator.advance(0.3);
    animator.advance(0.3);
    expect(animator.state).toBe('Jump');
    animator.advance(1); // past 0.9 of the jump
    animator.advance(0.01); // the controller sees it on the next frame: back to Idle
    expect(states.slice(0, 4)).toEqual(['Idle', 'Walk', 'Jump', 'Idle']);
  });

  it('runs each state at its own speed', () => {
    const { hips, animator } = rig();
    animator.controller!.states.find((s) => s.name === 'Walk')!.speed = 0.5;
    animator.set('speed', 1); // stays walking
    animator.enterState('Walk', 0);
    animator.advance(0.5);
    expect(hips.transform.localPosition[0]).toBeCloseTo(1); // 0.25 s of a 4 m/s clip
  });

  it('saves the controller and reads it back', () => {
    const { animator } = rig();
    const copy = new Animator();
    copy.fromJson(animator.toJsonObject());
    expect(copy.controller).toEqual(animator.controller);
    expect(copy.controller).not.toBe(animator.controller);
    animator.useController(null);
    expect('controller' in animator.toJsonObject()).toBe(false);
    expect(animator.set('speed', 1)).toBe(false);
  });

  it('starts in the default state when it loads, even over a clip played before', async () => {
    const { animator } = rig();
    animator.play('Walk');
    animator.set('speed', 5);
    (animator as any).clipUris = [];
    await (animator as any).loadClips();
    expect([animator.state, animator.currentClip?.name, animator.get('speed')]).toEqual(['Idle', 'Idle', 0]);
  });
});
