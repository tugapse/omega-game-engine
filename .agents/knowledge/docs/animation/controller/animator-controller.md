# AnimatorController (`src/animation/controller/animator-controller.ts`)

This file defines the structure and logic for managing animation state machines, including parameters, states, transitions, and providing utilities to create and normalize controller data from JSON.

## Look here to
- How do I create a basic animation controller from a list of clip names?
- What is the process for loading and validating an existing animation controller from a JSON source?
- How can I modify the blending duration or exit time of an existing transition?
- Where is the logic to determine which condition modes are valid for a given `AnimatorParameterType`?
- How should I handle missing parameters or states when normalizing controller data?

## Not here
- The definition of the animation clips themselves (only their names are referenced).
- The actual runtime execution of the animation states (this file only defines the data structure).

## How it works
### Creating an empty controller
1. Call `AnimatorControllers.empty()` to return a default `AnimatorControllerData` object with empty arrays for parameters, states, and transitions.

### Creating a controller from clips
1. Call `AnimatorControllers.fromClips(clipNames)`:
    a. Iterates over `clipNames` to create an `AnimatorState` for each clip, positioning them in a grid layout.
    b. Determines the `defaultState` by checking if any state name matches "idle" (case-insensitive); otherwise, it uses the name of the first state created.
    c. Returns the assembled `AnimatorControllerData`.

### Normalizing JSON data
1. Call `AnimatorControllers.normalize(json)`:
    a. Checks if `json` is a valid object; returns `null` otherwise.
    b. Iterates through raw `parameters`, applying defaults if values are missing or invalid, and ensures uniqueness by name.
    c. Iterates through raw `states`, applying defaults for clip name, speed, and position, and filters out entries named `ANY_STATE`.
    d. Iterates through raw `transitions`:
        i. Filters transitions to ensure both `from` and `to` states exist in the parsed states.
        ii. For each transition, it iterates through raw `conditions`:
            - It looks up the parameter by name in the parsed parameters map.
            - It uses `AnimatorControllers.modesFor` to validate the condition mode against the parameter type.
            - It constructs the `AnimatorCondition`, applying defaults if the value is invalid.
        iii. It constructs the `AnimatorTransition`, ensuring `duration` is non-negative and `exitTime` is non-negative or `null`.
    e. Determines the `defaultState` by checking the raw data, falling back to the first state if necessary.
    f. Returns the fully constructed `AnimatorControllerData` or `null`.

## Changing it
### Adjusting default state logic in `fromClips`
1. Modify the logic within `AnimatorControllers.fromClips` to change how the `defaultState` is selected when no "Idle" state is present.
2. Ensure the fallback to `states[0]?.name ?? ''` remains robust.

### Customizing transition creation
1. Modify `AnimatorControllers.transition(from, to)` to accept optional arguments for `duration` or `exitTime`.
2. Update the function signature and return structure accordingly.

## Contracts & pitfalls
- `AnimatorControllerData` must be fully populated for runtime use; `normalize` handles missing fields by applying defaults.
- Transitions rely on the existence of states in the `states` array; transitions referencing non-existent states are filtered out during normalization.
- When normalizing, if a condition references a parameter name not present in the raw `parameters` list, that condition is skipped.
- `ANY_STATE` is a reserved string (`'*'`) used in `AnimatorTransition.from` to indicate any current state.

## Configuration
No configuration.
