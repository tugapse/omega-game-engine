# Switch Mapper (`src/input/switch-mapper.ts`)

This file contains pure logical functions responsible for transforming raw input states from various Nintendo Switch controller configurations (Pro, Dual, Single Left/Right, Vertical) into a standardized `CanonicalControllerState`.

## Look here to
- determine the correct mapping function based on the controller configuration (e.g., Pro, Dual, single-l).
- understand how sensor orientation affects IMU data processing for different Joy-Con mounting angles.
- find out how stick inputs are inverted or rotated for specific controller modes like single-handed use.
- see how the `CanonicalControllerState` is populated from raw HID device states.

## Not here
- The definition of `CanonicalControllerState` or `SwitchRawDeviceState` (see `src/input/switch-types.ts`).
- The logic for applying gyro calibration (see `src/input/switch-calibration.ts`).
- The logic for applying stick calibration (see `src/input/switch-calibration.ts`).

## How it works
### Mapping Pro Controller State
1. `mapProToCanonical` is called, setting `connected=true`, `transport='webhid'`, and `activeGrip='pro'`.
2. Raw button and stick states are copied directly to the output state.
3. Left and Right stick values are passed through `applyStickCalibration` after inverting the Y-axis (`-raw.leftStickY`).
4. `mapImuToMotion` is called using the 'pro' orientation to populate `out.motion`.
5. `resetMotionState` is called on `out.secondaryMotion`.

### Mapping Dual Joy-Con State
1. `mapDualToCanonical` is called, setting `connected=true`, `transport='webhid'`, and `activeGrip='dual'`.
2. Button/stick states are split between `leftRaw` and `rightRaw` inputs according to the mode's convention.
3. Left and Right stick values are passed through `applyStickCalibration` after inverting the Y-axis.
4. `mapImuToMotion` is called for the right raw state using 'upright-right' for `out.motion`.
5. `mapImuToMotion` is called for the left raw state using 'upright-left' for `out.secondaryMotion`.
6. `resetMotionState` is called on `out.secondaryMotion`.

### Mapping Single Left Joy-Con (Horizontal)
1. `mapSingleLeftToCanonical` is called, setting `activeGrip='single-l'`.
2. Face buttons are mapped according to a 90 deg CCW physical rotation (e.g., raw `left` -> `south`).
3. Stick inputs are rotated: `rotX = -raw.leftStickY` and `rotY = -raw.leftStickX`.
4. `applyStickCalibration` is used on the rotated values for `out.leftStick`.
5. `mapImuToMotion` is called using the 'horizontal-left' orientation.
6. `resetMotionState` is called on `out.secondaryMotion`.

### Mapping Single Right Joy-Con (Horizontal)
1. `mapSingleRightToCanonical` is called, setting `activeGrip='single-r'`.
2. Face buttons are mapped according to a 90 deg CW physical rotation (e.g., raw `a` -> `south`).
3. Stick inputs are used directly: `rotX = raw.rightStickY` and `rotY = raw.rightStickX`.
4. `applyStickCalibration` is used on the values for `out.leftStick`.
5. `mapImuToMotion` is called using the 'horizontal-right' orientation.
6. `resetMotionState` is called on `out.secondaryMotion`.

### Mapping Vertical Left Joy-Con
1. `mapVerticalLeftToCanonical` is called, setting `activeGrip='vertical-l'`.
2. Face buttons are mapped according to a vertical orientation (e.g., raw `down` -> `south`).
3. Left stick values are passed through `applyStickCalibration` after inverting the Y-axis.
4. `mapImuToMotion` is called using the 'upright-left' orientation.
5. `resetMotionState` is called on `out.secondaryMotion`.

### Mapping Vertical Right Joy-Con
1. `mapVerticalRightToCanonical` is called, setting `activeGrip='vertical-r'`.
2. Face buttons are mapped according to a vertical orientation (e.g., raw `b` -> `south`).
3. Right stick values are passed through `applyStickCalibration` after inverting the Y-axis.
4. `mapImuToMotion` is called using the 'upright-right' orientation.
5. `resetMotionState` is called on `out.secondaryMotion`.

## Changing it
### Adjusting IMU Orientation Mapping
1. Modify the conditional logic inside `mapImuToMotion` to change how raw accelerometer/gyro data is transformed for a specific `orientation` string.
2. Ensure that the corresponding orientation string is passed correctly by the calling mapping function (`mapProToCanonical`, etc.).

### Changing Button Assignments for a Specific Grip
1. Locate the relevant mapping function (e.g., `mapSingleLeftToCanonical`).
2. Update the assignments for `out.south`, `out.east`, `out.west`, and `out.north` by changing which raw field (`raw.x`, `raw.a`, etc.) is assigned to the canonical output field.

### Modifying Stick Inversion/Rotation for a Grip
1. In the target mapping function (e.g., `mapDualToCanonical`), locate the `applyStickCalibration` calls.
2. Adjust the input values passed to the calibration function (e.g., changing `-raw.leftStickY` to `raw.leftStickY`) to alter the inversion or rotation applied to the stick data.

## Contracts & pitfalls
- All mapping functions mutate the `out` parameter in-place; do not expect new objects to be returned.
- The `mapImuToMotion` function relies on the `orientation` string being precisely one of the five defined values.
- Stick inputs in Pro and Dual modes are expected to be inverted on the Y-axis (`-raw.Y`).
- Single-handed modes (`mapSingleLeftToCanonical`, `mapSingleRightToCanonical`) rely on specific physical rotations (90 deg CCW/CW) which dictate the button mapping.
- `mapImuToMotion` resets `out.secondaryMotion` if `raw.imuAvailable` is false.

## Configuration
No configuration.
