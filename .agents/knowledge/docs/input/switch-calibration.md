# SwitchCalibration (`src/input/switch-calibration.ts`)

This file defines the schemas, parsing logic, and application functions for project-persisted calibration settings for analog sticks and gyroscopes.

## Look here to
- How do I load or save the project's calibration settings from a JSON file?
- Where is the logic to resolve the final calibration profile based on device kind, slot, or ID?
- How should I modify the stick calibration application to use a different deadzone calculation?
- What are the default values for stick and gyro calibration if no profile is provided?
- How do I ensure that overrides are merged in the correct precedence order (default -> kind -> slot -> device)?

## Not here
- The structure of the raw input data (e.g., `StickAxes`, `Vec3Like` types) is defined in [./switch-types.ts](/src/input/switch-types.ts).
- The actual application of the resulting calibrated values is handled by functions that consume the output of `applyStickCalibration` and `applyGyroCalibration`.

## How it works
### Parsing a Calibration Config
1. The entry point `parseCalibrationConfig` accepts a string or object input.
2. It initializes a `SwitchCalibrationConfig` using `createDefaultCalibrationConfig()`.
3. It sanitizes and merges `defaultProfile` using `sanitizeProfileOverride` and `mergeProfile`.
4. It iterates over `obj.byKind`, `obj.bySlot`, and `obj.byDeviceId`, sanitizing each override using `sanitizeProfileOverride` and adding it to the respective configuration map if valid.
5. The final, merged `SwitchCalibrationConfig` is returned.

### Resolving the Effective Profile
1. `resolveCalibrationProfile` starts by creating a profile based on `config.defaultProfile` via `mergeProfile`.
2. It checks `lookup.deviceKind` and merges the corresponding override from `config.byKind` if present.
3. It checks `lookup.slotIndex` and merges the corresponding override from `config.bySlot` if present.
4. It checks `lookup.deviceId` and merges the corresponding override from `config.byDeviceId` if present.
5. The final, most specific profile is returned.

### Applying Stick Calibration
1. `applyStickCalibration` takes raw X/Y inputs and the `calibration`.
2. It first subtracts `calibration.offsetX` and `calibration.offsetY`.
3. It applies axis inversion if `calibration.invertX` or `calibration.invertY` is true.
4. It calculates the magnitude and checks if it falls within the `deadzone`. If so, output is (0, 0).
5. If outside the deadzone, it calculates a `rescaled` value based on the deadzone threshold.
6. It scales the original (offset/inverted) coordinates by the ratio of `rescaled` to `magnitude` and clamps the result into `out`.

### Applying Gyro Calibration
1. `applyGyroCalibration` uses `DEFAULT_GYRO_CALIBRATION` if no `calibration` is provided.
2. It subtracts the respective offsets (`offsetX`, `offsetY`, `offsetZ`) from the raw inputs.
3. It checks if the absolute value of each resulting axis is less than or equal to the `deadzone`. If so, the output for that axis is 0; otherwise, the offset-subtracted value is used.

## Changing it
### Modifying the Profile Precedence Order
1. Change the logic within `resolveCalibrationProfile` to alter the sequence of `mergeProfile` calls.
2. If changing the order, ensure that the `CalibrationLookup` structure correctly maps to the desired precedence.

### Changing Stick Deadzone Clamping Behavior
1. Modify the `clampDeadzone` function in `src/input/switch-calibration.ts`.
2. If the clamping logic changes, ensure `mergeStick` correctly utilizes the new clamping function for overrides.

### Adding a New Calibration Parameter to Stick Calibration
1. Update the `StickCalibration` interface in `src/input/switch-calibration.ts`.
2. Update `DEFAULT_STICK_CALIBRATION` to include the new parameter.
3. Update `cloneStickCalibration` to handle the new parameter.
4. Update `sanitizeStickOverride` and `mergeStick` to correctly process and apply the new parameter.

## Contracts & pitfalls
- The merge order for `SwitchCalibrationConfig` is strictly: `defaultProfile` $\rightarrow$ `byKind` $\rightarrow$ `bySlot` $\rightarrow$ `byDeviceId`.
- `applyStickCalibration` assumes that the input `rawX` and `rawY` are within a range where the magnitude calculation is meaningful for scaling.
- `clampDeadzone` enforces a hard upper limit of 0.95 on the deadzone value for stick calibration.
- `parseCalibrationConfig` relies on `JSON.parse` for string inputs; malformed JSON will cause runtime errors unless handled upstream.
- `applyGyroCalibration` defaults to `DEFAULT_GYRO_CALIBRATION` if `calibration` is undefined, which is safe but masks configuration issues.

## Configuration
No configuration.
