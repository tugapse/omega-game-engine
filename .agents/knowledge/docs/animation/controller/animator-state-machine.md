# AnimatorStateMachine (`animation/controller/animator-state-machine.ts`)

This class manages the state and parameter values for an animation controller, determining the next transition based on current state, time, and parameter conditions without playing clips itself.

## Look here to
- how to force the state machine to switch to a specific state by name
- what happens when replacing the underlying controller data (`replace` method)
- how to check if a specific parameter condition is met (`holds` method)
- how to determine the next transition based on normalized time (`next` method)
- how to reset all parameter values to their defaults (`resetValues` method)

## Not here
- The actual animation clip playback logic (handled by the Animator, which consumes the output of this class).
- The definitions for `AnimatorControllerData`, `AnimatorState`, `AnimatorTransition`, etc., which are imported from `./animator-controller`.

## How it works
### Initialization and State Entry
1. Instantiate `AnimatorStateMachine` with `AnimatorControllerData`.
2. Call `resetValues()` to set all parameters to their initial default values.
3. Call `enter(name)` to set the `current` state to the specified state found in `data.states`.

### Determining the Next Transition
1. Call `next(normalizedTime)` with the current clip's progress.
2. Identify potential transitions by first checking `ANY_STATE` transitions (excluding the current state) and then checking transitions originating from the `current` state.
3. Iterate through candidates:
    a. Skip if `t.exitTime` is set and `normalizedTime` is less than `t.exitTime`.
    b. Skip if `t.exitTime` is null and there are no conditions.
    c. Check if all conditions in `t.conditions` hold using `holds()`. If not, skip.
    d. If conditions hold, unset any trigger parameters used by the transition in `this.values`.
    e. Update `this.current` to the transition's `to` state.
    f. Return the transition `t`.
4. If no transition is found, return `null`.

## Changing it
### Modifying Transition Priority
1. Modify the logic within `next(normalizedTime)` to change the order in which `candidates` are constructed (currently, `ANY_STATE` transitions are checked before state-specific ones).
2. If changing the order affects how `ANY_STATE` transitions are evaluated, ensure the fallback logic for transitions with no conditions is still appropriate.

### Altering Parameter Evaluation Logic
1. Modify the `switch` statement inside `holds(c: AnimatorCondition)` to change how numeric comparisons (`greater`, `less`) or boolean checks (`true`, `false`) are performed against the stored values.

## Contracts & pitfalls
- The `next` method assumes that if a transition has no conditions and no exit time, it should be evaluated every frame (and thus might cause rapid state changes if not handled by the caller).
- When calling `replace()`, parameter values from the old controller are only retained if the new controller's parameter definition matches the old one's type.
- Triggers used in a successful transition are automatically unset in `this.values` within the `next` method.
- The `set` method enforces type conversion: floats are coerced to `Number`, and booleans/triggers are coerced to `Boolean`.

## Configuration
No configuration.
