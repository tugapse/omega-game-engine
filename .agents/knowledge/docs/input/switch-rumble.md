# SwitchRumbleEncoder (`src/input/switch-rumble.ts`)

This file provides utilities to encode and build the 4-byte and 9-byte data structures required to control Nintendo Switch HD Rumble motors via report 0x10.

## Look here to
- How do I generate the 9-byte payload for a rumble command?
- What are the default parameters for a neutral/off rumble state?
- How do I calculate the 4-byte encoding for specific low and high frequencies?
- Where are the predefined rumble intensity presets for common feedback?

## Not here
- The actual transmission or sending of the rumble report: this file only builds the payload.
- Logic for managing motor state over time: this is handled by `SwitchControllerManager`.

## How it works
### Building the 9-byte Rumble Report
1. Initialize a 9-byte `Uint8Array` payload.
2. Set the first byte (`payload[0]`) to the provided `packetCounter` masked with `0x0f`.
3. If `left` parameters exist and `left.amplitude > 0`, call `encodeHdRumble` for the left motor starting at offset 1. Otherwise, call `encodeHdRumble` with neutral parameters (160Hz, 320Hz, 0 amplitude) at offset 1.
4. If `right` parameters exist and `right.amplitude > 0`, call `encodeHdRumble` for the right motor starting at offset 5. Otherwise, call `encodeHdRumble` with neutral parameters (160Hz, 320Hz, 0 amplitude) at offset 5.
5. Return the constructed `payload`.

### Encoding a Single HD Rumble Motor Command
1. Clamp the input `amplitude` between 0 and 1. If amplitude is 0, write the `NEUTRAL_RUMBLE_MOTOR` bytes to the output buffer and return.
2. Clamp `lowFreq` and `highFreq` to their defined operational ranges.
3. Calculate `encodedHexHf` and `encodedHexLf` using logarithmic scaling based on the frequencies.
4. Calculate the piecewise `encodedAmp` based on the input amplitude using specific logarithmic formulas and thresholds (0.23 and 0.117).
5. Derive `hfAmp`, `lfAmpLow`, and `lfAmpParity` from `encodedAmp`.
6. Write the resulting 4 bytes (`hf`, `hfAmp`, `lf`, `lfAmpLow`) into the provided `out` buffer starting at `offset`.

## Changing it
### Adjusting Rumble Presets
1. Modify the `SWITCH_RUMBLE_PRESETS` object to change the default `lowFreq`, `highFreq`, or `amplitude` for a named preset (e.g., 'tap').
2. If the preset relies on a specific duration, ensure the calling code respects the `durationMs` property if it needs to manage timing.

### Changing Frequency/Amplitude Mapping
1. Modify the clamping ranges within `encodeHdRumble` for `lowFreq` or `highFreq` if the hardware limits change.
2. Adjust the thresholds (0.23 or 0.117) or the logarithmic calculations within `encodeHdRumble` if the required mapping curve for amplitude needs modification.

## Contracts & pitfalls
- `encodeHdRumble` assumes the output `Uint8Array` has at least 4 bytes available starting at `offset`.
- The `buildRumbleReport` function relies on the caller providing `packetCounter` correctly for sequencing.
- If `left` or `right` parameters are provided but `amplitude` is 0, the neutral motor state is enforced, overriding any frequency inputs.
- The amplitude encoding logic in `encodeHdRumble` is highly sensitive to the specific piecewise functions used; altering these without understanding the underlying LRA specification will likely result in incorrect motor behavior.

## Configuration
No configuration.
