# Switch Gamepad Fallback Mapper (`src/input/switch-gamepad-fallback.ts`)

This file translates raw W3C Gamepad API snapshots into a standardized `CanonicalControllerState`, specifically designed to emulate Nintendo Switch controller behavior while avoiding per-frame memory allocations.

## Look here to
- How to determine if a specific W3C Gamepad API device ID corresponds to a 'dual', 'single-l', or 'single-r' grip mode.
- How to map standard gamepad button indices (0-17) to the `CanonicalControllerState` fields.
- Where to find the function to safely retrieve connected gamepads from the browser environment.
- How to apply stick calibration data from `SwitchCalibrationProfile` during mapping.

## Not here
- The definition of `CanonicalControllerState` or `SwitchCalibrationProfile` (see `./switch-types`).
- The logic for applying stick calibration (see `./switch-calibration`).
- The overall system entry point for input handling (see [index.md](/index.md)).

## How it works
### Mapping a single gamepad snapshot
1. `mapGamepadToCanonical` is called, taking a `GamepadLike` snapshot, a `SwitchCalibrationProfile`, and a mutable `CanonicalControllerState` (`out`).
2. `out.connected`, `out.transport`, and `out.activeGrip` are initialized using properties from the input `gamepad` and `inferGamepadGrip`.
3. Button states (South, East, West, North, ShoulderL, TriggerR, etc.) are determined by calling `isButtonPressed` for the corresponding button index on the `gamepad`.
4. Axis values (LX, LY, RX, RY) are read from `gamepad.axes`, defaulting to 0 if undefined.
5. `applyStickCalibration` is called for the left and right sticks, writing results into `out.leftStick` and `out.rightStick`.
6. `resetMotionState` is called for `out.motion` and `out.secondaryMotion`.

### Retrieving connected gamepads
1. `getBrowserGamepads` checks if `navigator` and `navigator.getGamepads` exist in the environment.
2. If available, it calls `navigator.getGamepads()` and returns the resulting array, ensuring it is an array of `GamepadLike | null`.

## Changing it
### Modifying grip inference logic
1. Modify the conditional checks within `inferGamepadGrip` to recognize new device ID patterns.
2. Ensure the new patterns correctly map to existing or new `SwitchGripMode` values defined in `./switch-types`.

### Adjusting button mapping
1. Locate the section in `mapGamepadToCanonical` corresponding to the button you wish to change (e.g., `out.south = isButtonPressed(gamepad, 0);`).
2. Update the button index (e.g., change `0` to `N`) if the underlying W3C Gamepad API has shifted the button layout.

## Contracts & pitfalls
- `mapGamepadToCanonical` mutates the `out` object in-place; do not expect it to return a new state.
- `isButtonPressed` relies on button values being either `true` or greater than `0.5` for analog triggers/buttons.
- `mapGamepadToCanonical` assumes standard button indices (0-17) and axis indices (0-3) are present on the `GamepadLike` object.
- `getBrowserGamepads` will return an empty array if running in an environment without `navigator.getGamepads`.

## Configuration
No configuration.
